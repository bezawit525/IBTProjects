export const AREAS = ['Bole', 'Piassa', 'Megenagna', 'Kazanchis'] as const;
export type Area = (typeof AREAS)[number];

export type OrderStatus =
  'PENDING' | 'PREPARING' | 'ON_THE_WAY' | 'DELIVERED' | 'CANCELLED';

export interface OrderDishItem {
  name: string;
  price: number;
}

export interface Order {
  readonly id: number;
  readonly customerId: number;
  readonly restaurantId: number;
  courierId?: number;
  customerName: string;
  area: Area;
  status: OrderStatus;
  dishes: OrderDishItem[];
  teleBirrPhone?: string;
  total: number;
  phone?: string;
  totalSantim: number;
  lines?: { dishId: number; quantity: number }[];
}
