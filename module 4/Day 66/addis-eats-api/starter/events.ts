export interface OrderStatusEvent {
  orderId: number;
  status: string;
  at: string;
}

export const ORDER_EVENTS = {
  status: 'order.status',
  created: 'order.created',
  cancelled: 'order.cancelled',
} as const;
