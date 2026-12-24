import type { Order } from './orders/order.types';

export const seedOrders: Order[] = [
  { id: 1, customerName: 'Abebe', area: 'Bole', status: 'pending', dishes: [{ name: 'Kitfo', price: 35000 }], teleBirrPhone: '0912345678', total: 35000 },
  { id: 2, customerName: 'Marta', area: 'Piassa', status: 'preparing', dishes: [{ name: 'Doro Wot', price: 40000 }], total: 40000 },
  { id: 3, customerName: 'Hana', area: 'Megenagna', status: 'ready', dishes: [{ name: 'Shiro', price: 25000 }], total: 25000 },
  { id: 4, customerName: 'Dawit', area: 'Kazanchis', status: 'pending', dishes: [{ name: 'Chechebsa', price: 22000 }], total: 22000 },
  { id: 5, customerName: 'Selam', area: 'Bole', status: 'delivered', dishes: [{ name: 'Kitfo', price: 35000 }], total: 35000 },
  { id: 6, customerName: 'Miki', area: 'Piassa', status: 'preparing', dishes: [{ name: 'Shiro', price: 25000 }], total: 25000 },
  { id: 7, customerName: 'Nahom', area: 'Megenagna', status: 'ready', dishes: [{ name: 'Doro Wot', price: 40000 }], total: 40000 },
  { id: 8, customerName: 'Rahel', area: 'Kazanchis', status: 'out-for-delivery', dishes: [{ name: 'Kitfo', price: 35000 }], total: 35000 },
  { id: 9, customerName: 'Bereket', area: 'Bole', status: 'pending', dishes: [{ name: 'Chechebsa', price: 22000 }], total: 22000 },
  { id: 10, customerName: 'Liya', area: 'Piassa', status: 'delivered', dishes: [{ name: 'Doro Wot', price: 40000 }], total: 40000 },
  { id: 11, customerName: 'Yonas', area: 'Megenagna', status: 'preparing', dishes: [{ name: 'Shiro', price: 25000 }], total: 25000 },
  { id: 12, customerName: 'Meron', area: 'Kazanchis', status: 'ready', dishes: [{ name: 'Kitfo', price: 35000 }], total: 35000 },
];
