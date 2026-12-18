import type { Role } from '../common/decorators/roles.decorator.js';
import type { OrderStatus } from './order.types.js';

export interface Transition {
  to: OrderStatus;
  roles: readonly Role[];
}

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'PENDING',
  'PREPARING',
  'ON_THE_WAY',
  'DELIVERED',
  'CANCELLED',
] as const;

export const TRANSITIONS: Record<OrderStatus, readonly Transition[]> = {
  PENDING: [
    { to: 'PREPARING', roles: ['restaurant'] },
    { to: 'CANCELLED', roles: ['customer', 'restaurant'] },
  ],
  PREPARING: [
    { to: 'ON_THE_WAY', roles: ['restaurant'] },
    { to: 'CANCELLED', roles: ['restaurant'] },
  ],
  ON_THE_WAY: [
    { to: 'DELIVERED', roles: ['courier'] },
    { to: 'CANCELLED', roles: ['staff'] },
  ],
  DELIVERED: [],
  CANCELLED: [],
};
