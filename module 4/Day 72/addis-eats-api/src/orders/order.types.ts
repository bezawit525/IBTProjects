export const AREAS = ['Bole', 'Piassa', 'Megenagna', 'Kazanchis'] as const;
export type Area = (typeof AREAS)[number];

export type OrderStatus =
  | 'PENDING'
  | 'PREPARING'
  | 'ON_THE_WAY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface OrderLine {
  dishId: number;
  name: string;
  quantity: number;
  unitPriceSantim: number;
}

export interface Order {
  readonly id: number;
  readonly customerId: number;
  readonly restaurantId: number;
  courierId?: number;
  customerName: string;
  area: Area;
  status: OrderStatus;
  lines: OrderLine[];
  teleBirrPhone?: string;
  phone?: string;
  totalSantim: number;
}
