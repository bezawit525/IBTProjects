import type { OrderStatus } from '../src/orders/order.types.js';

export interface Transition {
  to: OrderStatus;
  roles: readonly ('customer' | 'restaurant' | 'courier' | 'staff')[];
}

// Starter transition table — contains two intentional bugs for verification practice:
// Bug 1: PREPARING omits CANCELLED
// Bug 2: ON_THE_WAY -> CANCELLED allows 'courier' instead of 'staff' only
export const TRANSITIONS: Record<OrderStatus, readonly Transition[]> = {
  PENDING: [
    { to: 'PREPARING', roles: ['restaurant'] },
    { to: 'CANCELLED', roles: ['customer', 'restaurant'] },
  ],
  PREPARING: [{ to: 'ON_THE_WAY', roles: ['restaurant'] }],
  ON_THE_WAY: [
    { to: 'DELIVERED', roles: ['courier'] },
    { to: 'CANCELLED', roles: ['courier'] },
  ],
  DELIVERED: [],
  CANCELLED: [],
};
