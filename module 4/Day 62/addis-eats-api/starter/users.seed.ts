// Seeded users spanning all four roles (customer, courier, restaurant, staff) for Day 62
export const STARTER_AUTHZ_USERS = [
  { id: 1, email: 'almaz@example.et', roles: ['customer'] },
  { id: 2, email: 'dawit@example.et', roles: ['customer'] },
  { id: 3, email: 'courier@addiseats.et', roles: ['courier'] },
  { id: 4, email: 'restaurant@addiseats.et', roles: ['restaurant'], restaurantId: 1 },
  { id: 5, email: 'staff@addiseats.et', roles: ['staff'] },
];
