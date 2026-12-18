import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PinoLogger } from 'nestjs-pino';
import type { AuthUser } from '../common/decorators/current-user.decorator.js';
import { OrderNotFoundError } from '../common/errors/domain.errors.js';
import { formatEtb } from '../common/utils/format-etb.js';
import { dishes } from '../dishes/dish.types.js';
import {
  NOTIFICATIONS_QUEUE,
  type NotificationsQueuePort,
} from '../queue/queue.interface.js';
import { ORDER_INTERNAL_EVENTS } from '../shared/events.js';
import type { CreateOrderDto } from './dto/create-order.dto.js';
import type { Area, Order, OrderStatus } from './order.types.js';
import { ORDER_SEED } from './orders.seed.js';

@Injectable()
export class OrdersService {
  private readonly rows: Order[] = ORDER_SEED.map((o) => ({
    ...o,
    dishes: [...o.dishes],
    lines: o.lines ? o.lines.map((l) => ({ ...l })) : undefined,
  }));

  constructor(
    private readonly logger: PinoLogger,
    @Inject(NOTIFICATIONS_QUEUE) private readonly queue: NotificationsQueuePort,
    private readonly events: EventEmitter2,
  ) {
    this.logger.setContext(OrdersService.name);
  }

  all(user: AuthUser, area?: Area): Order[] {
    let visible: Order[];
    if (user.roles.includes('staff')) {
      visible = [...this.rows];
    } else if (user.roles.includes('courier')) {
      visible = this.rows.filter(
        (o) => o.courierId === user.id || o.customerId === user.id,
      );
    } else if (user.roles.includes('restaurant')) {
      visible = this.rows.filter(
        (o) =>
          (user.restaurantId !== undefined &&
            o.restaurantId === user.restaurantId) ||
          o.customerId === user.id,
      );
    } else {
      visible = this.rows.filter((o) => o.customerId === user.id);
    }

    const filtered = area ? visible.filter((o) => o.area === area) : visible;
    return [...filtered].sort((a, b) => b.id - a.id);
  }

  findOne(id: number): Order {
    const order = this.rows.find((x) => x.id === id);
    if (!order) throw new OrderNotFoundError(id);
    return order;
  }

  remove(id: number): void {
    const i = this.rows.findIndex((x) => x.id === id);
    if (i < 0) throw new OrderNotFoundError(id);
    this.rows.splice(i, 1);
    this.logger.warn({ orderId: id }, 'order removed');
  }

  cancel(id: number, user?: AuthUser): Order {
    const order = this.findOne(id);
    if (!user?.roles.includes('staff') && order.status !== 'PENDING') {
      throw new ConflictException(
        `Cannot cancel order in status ${order.status}`,
      );
    }
    order.status = 'CANCELLED';
    this.logger.info({ orderId: id }, 'order cancelled');
    this.events.emit(ORDER_INTERNAL_EVENTS.statusChanged, order);
    return order;
  }

  async slow(): Promise<{ message: string }> {
    await new Promise((r) => setTimeout(r, 6000));
    return { message: 'slow response' };
  }

  create(dto: CreateOrderDto, user: AuthUser): Order {
    const selected = dto.lines.map((line) => {
      const d = dishes.find((x) => x.id === line.dishId);
      if (!d) throw new BadRequestException(`Dish ${line.dishId} not found`);
      return { d, quantity: line.quantity };
    });

    const restaurantId = selected[0].d.restaurantId;
    if (selected.some((x) => x.d.restaurantId !== restaurantId)) {
      throw new BadRequestException(
        'All dishes in a single order must belong to the same restaurant',
      );
    }

    const totalSantim = selected.reduce(
      (sum, x) => sum + x.d.priceSantim * x.quantity,
      0,
    );
    const order: Order = {
      id: Math.max(...this.rows.map((o) => o.id), 0) + 1,
      customerId: user.id,
      restaurantId,
      customerName: dto.customerName ?? user.email.split('@')[0],
      area: dto.area as Area,
      status: 'PENDING',
      dishes: selected.map((x) => ({
        name: x.d.name,
        price: x.d.priceSantim / 100,
      })),
      phone: dto.phone,
      teleBirrPhone: dto.phone,
      total: totalSantim / 100,
      totalSantim,
      lines: dto.lines.map((l) => ({ dishId: l.dishId, quantity: l.quantity })),
    };
    this.rows.push(order);
    this.logger.info(
      {
        orderId: order.id,
        customerId: order.customerId,
        area: order.area,
        totalSantim: order.totalSantim,
        totalFormatted: formatEtb(order.totalSantim),
      },
      'order created',
    );
    void this.queue
      .add(
        'order-confirmed',
        { orderId: order.id },
        { jobId: `order-confirmed:${order.id}` },
      )
      .catch((err: unknown) => {
        this.logger.error(
          {
            orderId: order.id,
            err: err instanceof Error ? err.message : String(err),
          },
          'failed to enqueue order-confirmed job',
        );
      });
    this.events.emit(ORDER_INTERNAL_EVENTS.created, order);
    return order;
  }

  updateStatus(id: number, status: OrderStatus, user?: AuthUser): Order {
    const order = this.findOne(id);
    if (
      user &&
      !user.roles.includes('staff') &&
      user.roles.includes('courier') &&
      (order.status !== 'ON_THE_WAY' || status !== 'DELIVERED')
    ) {
      throw new ForbiddenException(
        'Couriers may only transition an ON_THE_WAY order to DELIVERED',
      );
    }

    const allowed: Record<OrderStatus, OrderStatus[]> = {
      PENDING: ['PREPARING', 'CANCELLED'],
      PREPARING: ['ON_THE_WAY', 'CANCELLED'],
      ON_THE_WAY: ['DELIVERED'],
      DELIVERED: [],
      CANCELLED: [],
    };
    if (!allowed[order.status].includes(status)) {
      throw new ConflictException(
        `Cannot change status from ${order.status} to ${status}`,
      );
    }
    order.status = status;
    this.logger.info({ orderId: id, status }, 'order status updated');
    this.events.emit(ORDER_INTERNAL_EVENTS.statusChanged, order);
    return order;
  }
}
