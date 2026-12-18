import type { Order, OrderStatus } from '../orders/order.types.js';

export interface OrderStatusEvent {
  orderId: number;
  status: OrderStatus;
  at: string;
}

export interface OrderStatusChangedPayload {
  order: Order;
  orderId: number;
  from: OrderStatus;
  to: OrderStatus;
  customerId: number;
  courierId?: number;
}

export interface OrderCreatedEvent {
  orderId: number;
  restaurantId: number;
  status: OrderStatus;
  at: string;
}

export interface DishUpdatedEvent {
  dishId: number;
  restaurantId: number;
  name: string;
  priceSantim: number;
  available: boolean;
  at: string;
}

export const ORDER_EVENTS = {
  status: 'order.status',
  created: 'order.created',
  cancelled: 'order.cancelled',
} as const;

export const ORDER_INTERNAL_EVENTS = {
  created: 'order.internal.created',
  statusChanged: 'order.status.changed',
} as const;

export const DISH_EVENTS = {
  updated: 'dish.updated',
} as const;

export const DISH_INTERNAL_EVENTS = {
  updated: 'dish.updated',
} as const;

export function toOrderStatusEvent(order: Order): OrderStatusEvent {
  return {
    orderId: order.id,
    status: order.status,
    at: new Date().toISOString(),
  };
}

export function toOrderCreatedEvent(order: Order): OrderCreatedEvent {
  return {
    orderId: order.id,
    restaurantId: order.restaurantId,
    status: order.status,
    at: new Date().toISOString(),
  };
}
