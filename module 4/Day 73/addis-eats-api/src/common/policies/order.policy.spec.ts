import { OrderPolicy } from './order.policy.js';
import type { AuthUser } from '../decorators/current-user.decorator.js';
import type { Order } from '../../orders/order.types.js';

describe('OrderPolicy', () => {
  const policy = new OrderPolicy();

  const almaz: AuthUser = {
    id: 1,
    email: 'almaz@example.et',
    roles: ['customer'],
  };
  const dawit: AuthUser = {
    id: 2,
    email: 'dawit@example.et',
    roles: ['customer'],
  };
  const courier: AuthUser = {
    id: 3,
    email: 'courier@addiseats.et',
    roles: ['courier'],
  };
  const otherCourier: AuthUser = {
    id: 99,
    email: 'other-courier@addiseats.et',
    roles: ['courier'],
  };
  const staff: AuthUser = {
    id: 5,
    email: 'staff@addiseats.et',
    roles: ['staff'],
  };

  const pendingOrder: Order = {
    id: 1,
    customerId: 1,
    restaurantId: 1,
    courierId: 3,
    customerName: 'Almaz',
    area: 'Bole',
    status: 'PENDING',
    lines: [{ dishId: 1, name: 'Kitfo', quantity: 1, unitPriceSantim: 35000 }],
    totalSantim: 35000,
  };

  it('lets the owner cancel their own PENDING order', () => {
    expect(policy.can(almaz, 'cancel', pendingOrder)).toBe(true);
  });

  it('lets staff bypass ownership and state on any order action', () => {
    const delivered: Order = { ...pendingOrder, status: 'DELIVERED' };
    expect(policy.can(staff, 'read', delivered)).toBe(true);
    expect(policy.can(staff, 'cancel', delivered)).toBe(true);
  });

  it('refuses a customer reading another customer order', () => {
    expect(policy.can(dawit, 'read', pendingOrder)).toBe(false);
  });

  it('refuses an owner cancelling an order once it is ON_THE_WAY', () => {
    const moving: Order = { ...pendingOrder, status: 'ON_THE_WAY' };
    expect(policy.can(almaz, 'cancel', moving)).toBe(false);
  });

  it('refuses a courier cancelling an order they are assigned to', () => {
    expect(policy.can(courier, 'cancel', pendingOrder)).toBe(false);
  });

  it('refuses an unassigned courier updating status on an ON_THE_WAY order', () => {
    const moving: Order = { ...pendingOrder, status: 'ON_THE_WAY' };
    expect(policy.can(otherCourier, 'updateStatus', moving)).toBe(false);
  });

  it('refuses an assigned courier updating status when order is DELIVERED', () => {
    const delivered: Order = { ...pendingOrder, status: 'DELIVERED' };
    expect(policy.can(courier, 'updateStatus', delivered)).toBe(false);
  });

  it('lets an assigned courier update status when order is ON_THE_WAY', () => {
    const moving: Order = { ...pendingOrder, status: 'ON_THE_WAY' };
    expect(policy.can(courier, 'updateStatus', moving)).toBe(true);
  });
});
