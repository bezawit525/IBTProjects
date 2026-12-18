export interface OrderStatusChangedPayload {
  orderId: number;
  from: string;
  to: string;
  customerId: number;
  courierId?: number;
}

export interface DishUpdatedPayload {
  dishId: number;
  restaurantId: number;
  name: string;
  priceSantim: number;
  available: boolean;
  at: string;
}

export const INTERNAL_EVENTS = {
  orderStatusChanged: 'order.status.changed',
  dishUpdated: 'dish.updated',
} as const;
