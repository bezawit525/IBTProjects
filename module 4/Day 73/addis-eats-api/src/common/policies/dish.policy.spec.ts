import type { Dish } from '../../dishes/dish.types.js';
import type { AuthUser } from '../decorators/current-user.decorator.js';
import { DishPolicy } from './dish.policy.js';

describe('DishPolicy', () => {
  const policy = new DishPolicy();

  const staff: AuthUser = {
    id: 5,
    email: 'staff@addiseats.et',
    roles: ['staff'],
  };
  const ownerRestaurant: AuthUser = {
    id: 4,
    email: 'restaurant@addiseats.et',
    roles: ['restaurant'],
    restaurantId: 1,
  };
  const otherRestaurant: AuthUser = {
    id: 14,
    email: 'yod@addiseats.et',
    roles: ['restaurant'],
    restaurantId: 2,
  };
  const restaurantWithoutTenant: AuthUser = {
    id: 15,
    email: 'unassigned@addiseats.et',
    roles: ['restaurant'],
  };
  const customer: AuthUser = {
    id: 1,
    email: 'almaz@example.et',
    roles: ['customer'],
  };
  const courier: AuthUser = {
    id: 3,
    email: 'courier@addiseats.et',
    roles: ['courier'],
  };

  const dishOwnedByOne: Dish = {
    id: 1,
    restaurantId: 1,
    name: 'Kitfo',
    priceSantim: 35000,
    available: true,
  };

  it('allows staff to edit any dish', () => {
    expect(policy.can(staff, 'edit', dishOwnedByOne)).toBe(true);
  });

  it('allows staff to manage any dish', () => {
    expect(policy.can(staff, 'manage', dishOwnedByOne)).toBe(true);
  });

  it('allows owning restaurant to edit its own dish', () => {
    expect(policy.can(ownerRestaurant, 'edit', dishOwnedByOne)).toBe(true);
  });

  it('allows owning restaurant to manage (image) its own dish', () => {
    expect(policy.can(ownerRestaurant, 'manage', dishOwnedByOne)).toBe(true);
  });

  it('refuses another restaurant editing restaurant 1 dish', () => {
    expect(policy.can(otherRestaurant, 'edit', dishOwnedByOne)).toBe(false);
  });

  it('refuses another restaurant managing restaurant 1 dish', () => {
    expect(policy.can(otherRestaurant, 'manage', dishOwnedByOne)).toBe(false);
  });

  it('refuses restaurant role with missing restaurantId on edit', () => {
    expect(policy.can(restaurantWithoutTenant, 'edit', dishOwnedByOne)).toBe(false);
  });

  it('refuses restaurant role with missing restaurantId on manage', () => {
    expect(policy.can(restaurantWithoutTenant, 'manage', dishOwnedByOne)).toBe(false);
  });

  it('refuses customer on edit', () => {
    expect(policy.can(customer, 'edit', dishOwnedByOne)).toBe(false);
  });

  it('refuses customer on manage', () => {
    expect(policy.can(customer, 'manage', dishOwnedByOne)).toBe(false);
  });

  it('refuses courier on edit', () => {
    expect(policy.can(courier, 'edit', dishOwnedByOne)).toBe(false);
  });

  it('refuses courier on manage', () => {
    expect(policy.can(courier, 'manage', dishOwnedByOne)).toBe(false);
  });
});
