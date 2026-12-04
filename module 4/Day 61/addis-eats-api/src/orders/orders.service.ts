import {
  Injectable,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { OrderNotFoundError } from '../common/errors/domain.errors.js';
import {
  orders,
  type Area,
  type Order,
  type OrderStatus,
} from './order.types.js';
import { dishes } from '../dishes/dish.types.js';
import type { CreateOrderDto } from './dto/create-order.dto.js';
@Injectable()
export class OrdersService {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(OrdersService.name);
  }
  all(area?: Area): Order[] {
    return area
      ? orders.filter((o) => o.area === area)
      : [...orders].sort((a, b) => b.id - a.id);
  }
  findOne(id: number): Order {
    const order = orders.find((x) => x.id === id);
    if (!order) throw new OrderNotFoundError(id);
    return order;
  }
  remove(id: number): void {
    const i = orders.findIndex((x) => x.id === id);
    if (i < 0) throw new OrderNotFoundError(id);
    orders.splice(i, 1);
    this.logger.warn({ orderId: id }, 'order removed');
  }
  async slow(): Promise<{ message: string }> {
    await new Promise((r) => setTimeout(r, 6000));
    return { message: 'slow response' };
  }
  create(dto: CreateOrderDto): Order {
    const selected = dto.lines.map((line) => {
      const d = dishes.find((x) => x.id === line.dishId);
      if (!d) throw new BadRequestException(`Dish ${line.dishId} not found`);
      return { d, quantity: line.quantity };
    });
    const totalSantim = selected.reduce(
      (sum, x) => sum + x.d.priceSantim * x.quantity,
      0,
    );
    const order: Order = {
      id: Math.max(...orders.map((o) => o.id), 0) + 1,
      customerName: dto.customerName,
      area: dto.area as Area,
      status: 'pending',
      dishes: selected.map((x) => ({
        name: x.d.name,
        price: x.d.priceSantim / 100,
      })),
      phone: dto.phone,
      teleBirrPhone: dto.phone,
      total: totalSantim / 100,
      totalSantim,
    };
    orders.push(order);
    this.logger.info(
      { orderId: order.id, area: order.area, totalSantim: order.totalSantim },
      'order created',
    );
    return order;
  }
  updateStatus(id: number, status: OrderStatus): Order {
    const order = this.findOne(id);
    const allowed: Record<OrderStatus, OrderStatus[]> = {
      pending: ['preparing', 'cancelled'],
      preparing: ['ready', 'cancelled'],
      ready: ['out-for-delivery', 'cancelled'],
      'out-for-delivery': ['delivered'],
      delivered: [],
      cancelled: [],
    };
    if (!allowed[order.status].includes(status))
      throw new ConflictException(
        `Cannot change status from ${order.status} to ${status}`,
      );
    order.status = status;
    this.logger.info({ orderId: id, status }, 'order status updated');
    return order;
  }
}
