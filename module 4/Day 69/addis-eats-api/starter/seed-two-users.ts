// Starter script for seeding two distinct customer accounts ('almaz' & 'dawit')
// plus restaurant and staff accounts with deterministic credentials.
export const TWO_USER_SEED = [
  { id: 1, email: 'almaz@example.et', role: 'customer', password: 'password123' },
  { id: 2, email: 'dawit@example.et', role: 'customer', password: 'password123' },
  { id: 4, email: 'restaurant@addiseats.et', role: 'restaurant', restaurantId: 1, password: 'password123' },
  { id: 5, email: 'staff@addiseats.et', role: 'staff', password: 'password123' },
];
