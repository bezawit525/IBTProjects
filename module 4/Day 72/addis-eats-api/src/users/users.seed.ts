import type { Role } from '../common/decorators/roles.decorator.js';

export interface SeedUserSpec {
  id: number;
  email: string;
  password: string;
  roles: Role[];
  restaurantId?: number;
}

export const USER_SEED_SPECS: SeedUserSpec[] = [
  {
    id: 1,
    email: 'almaz@example.et',
    password: 'password123',
    roles: ['customer'],
  },
  {
    id: 2,
    email: 'dawit@example.et',
    password: 'password123',
    roles: ['customer'],
  },
  {
    id: 3,
    email: 'courier@addiseats.et',
    password: 'password123',
    roles: ['courier'],
  },
  {
    id: 4,
    email: 'restaurant@addiseats.et',
    password: 'password123',
    roles: ['restaurant'],
    restaurantId: 1,
  },
  {
    id: 5,
    email: 'staff@addiseats.et',
    password: 'password123',
    roles: ['staff'],
  },
];
