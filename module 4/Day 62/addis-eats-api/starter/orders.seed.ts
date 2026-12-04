// Seeded orders owned by two distinct customers, linked to restaurantId & courierId
export const STARTER_AUTHZ_ORDERS = [
  { id: 1, customerId: 1, restaurantId: 1, status: 'PENDING' },
  { id: 2, customerId: 1, restaurantId: 1, courierId: 3, status: 'ON_THE_WAY' },
  { id: 3, customerId: 2, restaurantId: 2, status: 'PENDING' },
];
