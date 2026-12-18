import { Injectable } from '@nestjs/common';
import type { Order } from '../../orders/order.types.js';
import type { AuthUser } from '../decorators/current-user.decorator.js';

export type OrderAction = 'read' | 'cancel' | 'updateStatus';

@Injectable()
export class OrderPolicy {
  can(user: AuthUser, action: OrderAction, order: Order): boolean {
    if (user.roles.includes('staff')) return true;

    switch (action) {
      case 'read':
        return (
          order.customerId === user.id ||
          order.courierId === user.id ||
          (user.roles.includes('restaurant') &&
            user.restaurantId !== undefined &&
            order.restaurantId === user.restaurantId)
        );

      case 'cancel':
        return order.customerId === user.id && order.status === 'PENDING';

      case 'updateStatus':
        return (
          (user.roles.includes('courier') &&
            order.courierId === user.id &&
            order.status === 'ON_THE_WAY') ||
          (user.roles.includes('restaurant') &&
            user.restaurantId !== undefined &&
            order.restaurantId === user.restaurantId &&
            ['PENDING', 'PREPARING'].includes(order.status))
        );

      default: {
        const unreachable: never = action;
        return unreachable;
      }
    }
  }
}
