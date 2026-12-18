import type { Order } from './order.types.js';

export const ORDER_SEED: Order[] = [
  {
    id: 1,
    customerId: 1,
    restaurantId: 1,
    courierId: 3,
    customerName: 'Almaz',
    area: 'Bole',
    status: 'PENDING',
    teleBirrPhone: '0912345678',
    phone: '0912345678',
    totalSantim: 60000,
    lines: [
      { dishId: 1, name: 'Kitfo', quantity: 1, unitPriceSantim: 35000 },
      { dishId: 2, name: 'Shiro', quantity: 1, unitPriceSantim: 25000 },
    ],
  },
  {
    id: 2,
    customerId: 2,
    restaurantId: 2,
    courierId: 3,
    customerName: 'Dawit',
    area: 'Kazanchis',
    status: 'ON_THE_WAY',
    totalSantim: 40000,
    lines: [
      { dishId: 3, name: 'Doro Wot', quantity: 1, unitPriceSantim: 40000 },
    ],
  },
  {
    id: 3,
    customerId: 1,
    restaurantId: 1,
    courierId: 3,
    customerName: 'Almaz',
    area: 'Bole',
    status: 'ON_THE_WAY',
    totalSantim: 35000,
    lines: [
      { dishId: 1, name: 'Kitfo', quantity: 1, unitPriceSantim: 35000 },
    ],
  },
  {
    id: 4,
    customerId: 2,
    restaurantId: 2,
    courierId: 3,
    customerName: 'Dawit',
    area: 'Piassa',
    status: 'DELIVERED',
    totalSantim: 45000,
    lines: [
      { dishId: 4, name: 'Tibs', quantity: 1, unitPriceSantim: 45000 },
    ],
  },
];
