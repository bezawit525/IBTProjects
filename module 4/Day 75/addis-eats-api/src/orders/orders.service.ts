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
import { paginate, type Page, type PageQueryDto } from '../common/pagination.js';
import { getRequestId } from '../common/request-context.js';
import { formatEtb } from '../common/utils/format-etb.js';
import { DishesService } from '../dishes/dishes.service.js';
import {
  NOTIFICATIONS_QUEUE,
  type NotificationsQueuePort,
} from '../queue/queue.interface.js';
import { ORDER_INTERNAL_EVENTS } from '../shared/events.js';
import type { CreateOrderDto } from './dto/create-order.dto.js';
import { TRANSITIONS } from './order-transitions.js';
import type { Area, Order, OrderLine, OrderStatus } from './order.types.js';
import { ORDER_SEED } from './orders.seed.js';

@Injectable()
export class OrdersService {
  private readonly rows: Order[] = ORDER_SEED.map((o) => ({
    ...o,
    lines: o.lines.map((l) => ({ ...l })),
  }));

  constructor(
    private readonly logger: PinoLogger,
    @Inject(NOTIFICATIONS_QUEUE) private readonly queue: NotificationsQueuePort,
    private readonly events: EventEmitter2,
    private readonly dishes: DishesService,
  ) {
    this.logger.setContext(OrdersService.name);
  }

  all(
    user: AuthUser,
    query: PageQueryDto & { area?: Area } = { page: 1, pageSize: 20 },
  ): Page<Order> {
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

    const filtered = query.area
      ? visible.filter((o) => o.area === query.area)
      : visible;
    const sorted = [...filtered].sort((a, b) => b.id - a.id);
    return paginate(sorted, query);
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
    return this.updateStatus(id, 'CANCELLED', user);
  }

  async slow(): Promise<{ message: string }> {
    await new Promise((r) => setTimeout(r, 6000));
    return { message: 'slow response' };
  }

  create(dto: CreateOrderDto, user: AuthUser): Order {
    const uniqueDishIds = [...new Set(dto.lines.map((l) => l.dishId))];
    const foundDishes = this.dishes.findManyIn(uniqueDishIds);
    const byId = new Map(foundDishes.map((d) => [d.id, d]));

    const lines: OrderLine[] = dto.lines.map((line) => {
      const d = byId.get(line.dishId);
      if (!d) throw new BadRequestException(`Dish ${line.dishId} not found`);
      if (!d.available) {
        throw new BadRequestException(`Dish ${d.id} is currently unavailable`);
      }
      return {
        dishId: d.id,
        name: d.name,
        quantity: line.quantity,
        unitPriceSantim: d.priceSantim,
      };
    });

    const firstDish = byId.get(lines[0].dishId)!;
    const restaurantId = firstDish.restaurantId;
    if (
      lines.some((line) => byId.get(line.dishId)!.restaurantId !== restaurantId)
    ) {
      throw new BadRequestException(
        'All dishes in a single order must belong to the same restaurant',
      );
    }

    const totalSantim = lines.reduce(
      (sum, line) => sum + line.unitPriceSantim * line.quantity,
      0,
    );
    const order: Order = {
      id: Math.max(...this.rows.map((o) => o.id), 0) + 1,
      customerId: user.id,
      restaurantId,
      customerName: dto.customerName ?? user.email.split('@')[0],
      area: dto.area as Area,
      status: 'PENDING',
      lines,
      phone: dto.phone,
      teleBirrPhone: dto.phone,
      totalSantim,
    };
    const reqId = getRequestId();
    this.rows.push(order);
    this.logger.info(
      {
        reqId: reqId ?? null,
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
        { orderId: order.id, reqId },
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
    const rule = TRANSITIONS[order.status].find((t) => t.to === status);
    if (!rule) {
      throw new ConflictException(
        `Cannot change status from ${order.status} to ${status}`,
      );
    }

    const isStaff = user?.roles.includes('staff') ?? false;
    if (user && !isStaff && !rule.roles.some((r) => user.roles.includes(r))) {
      throw new ForbiddenException(
        `Role cannot transition order from ${order.status} to ${status}`,
      );
    }

    const from = order.status;
    order.status = status;
    this.logger.info({ orderId: id, from, status }, 'order status updated');
    this.events.emit(ORDER_INTERNAL_EVENTS.statusChanged, {
      order,
      orderId: order.id,
      from,
      to: order.status,
      customerId: order.customerId,
      courierId: order.courierId,
    });
    return order;
  }
}
