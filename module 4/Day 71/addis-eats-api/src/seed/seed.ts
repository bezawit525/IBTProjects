import argon2 from 'argon2';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export interface SeedUser {
  id: number;
  email: string;
  name: string;
  roles: string[];
  restaurantId?: number;
  passwordHash: string;
}

export interface SeedRestaurant {
  id: number;
  name: string;
  area: string;
  isOpen: boolean;
}

export interface SeedDish {
  id: number;
  restaurantId: number;
  name: string;
  priceSantim: number;
}

export interface SeedOrder {
  id: number;
  customerId: number;
  restaurantId: number;
  area: string;
  status: 'PENDING' | 'PREPARING' | 'ON_THE_WAY' | 'DELIVERED';
  totalSantim: number;
}

export interface SeedSupportMessage {
  id: number;
  customerId: number;
  text: string;
  category: null;
  triageStatus: 'PENDING';
}

export interface SeedDatabaseSnapshot {
  version: 1;
  users: SeedUser[];
  restaurants: SeedRestaurant[];
  dishes: SeedDish[];
  orders: SeedOrder[];
  supportMessages: SeedSupportMessage[];
}

function upsertById<T extends { id: number }>(existing: T[], desired: T[]): { items: T[]; inserted: number } {
  const map = new Map<number, T>();
  for (const row of existing) {
    map.set(row.id, row);
  }
  let inserted = 0;
  for (const item of desired) {
    if (!map.has(item.id)) {
      inserted += 1;
    }
    map.set(item.id, item);
  }
  return {
    items: [...map.values()].sort((a, b) => a.id - b.id),
    inserted,
  };
}

export async function runSeed(targetPath = './tmp/seed-state.json'): Promise<{
  path: string;
  action: 'seeded' | 'unchanged';
  counts: Record<string, number>;
}> {
  const fullPath = resolve(targetPath);
  let current: Partial<SeedDatabaseSnapshot> = {};
  if (existsSync(fullPath)) {
    current = JSON.parse(readFileSync(fullPath, 'utf8')) as Partial<SeedDatabaseSnapshot>;
  }

  const defaultHash = await argon2.hash('password123', { type: argon2.argon2id });
  const desiredUsers: SeedUser[] = [
    { id: 1, email: 'almaz@example.et', name: 'Almaz', roles: ['customer'], passwordHash: defaultHash },
    { id: 2, email: 'dawit@example.et', name: 'Dawit', roles: ['customer'], passwordHash: defaultHash },
    { id: 3, email: 'courier@addiseats.et', name: 'Kebede', roles: ['courier'], passwordHash: defaultHash },
    {
      id: 4,
      email: 'restaurant@addiseats.et',
      name: 'Yod Abyssinia',
      roles: ['restaurant'],
      restaurantId: 1,
      passwordHash: defaultHash,
    },
    { id: 5, email: 'staff@addiseats.et', name: 'Addis Staff', roles: ['staff'], passwordHash: defaultHash },
  ];

  // Preserve existing password hashes on repeated runs for strict idempotency
  const existingUsers = current.users ?? [];
  const mergedUsersInput = desiredUsers.map((u) => {
    const prev = existingUsers.find((p) => p.id === u.id);
    return prev ? { ...u, passwordHash: prev.passwordHash } : u;
  });

  const desiredRestaurants: SeedRestaurant[] = [
    { id: 1, name: 'Yod Abyssinia Kitchen', area: 'Bole', isOpen: true },
    { id: 2, name: 'Kategna Piassa', area: 'Piassa', isOpen: true },
  ];

  const desiredDishes: SeedDish[] = [
    { id: 1, restaurantId: 1, name: 'Special Kitfo', priceSantim: 42000 },
    { id: 2, restaurantId: 1, name: 'Doro Wat', priceSantim: 45000 },
    { id: 3, restaurantId: 2, name: 'Tibs Firfir', priceSantim: 36000 },
    { id: 4, restaurantId: 2, name: 'Shiro Tegamino', priceSantim: 25000 },
    { id: 5, restaurantId: 1, name: 'Beyaynetu Platter', priceSantim: 32000 },
    { id: 6, restaurantId: 2, name: 'Chechebsa', priceSantim: 22000 },
  ];

  const desiredOrders: SeedOrder[] = [
    { id: 1, customerId: 1, restaurantId: 1, area: 'Bole', status: 'PENDING', totalSantim: 42000 },
    { id: 2, customerId: 1, restaurantId: 1, area: 'Bole', status: 'PREPARING', totalSantim: 45000 },
    { id: 3, customerId: 2, restaurantId: 2, area: 'Piassa', status: 'ON_THE_WAY', totalSantim: 36000 },
    { id: 4, customerId: 2, restaurantId: 2, area: 'Piassa', status: 'DELIVERED', totalSantim: 25000 },
  ];

  const desiredSupport: SeedSupportMessage[] = [
    {
      id: 1,
      customerId: 1,
      text: 'My Telebirr transaction deducted 420 birr twice.',
      category: null,
      triageStatus: 'PENDING',
    },
  ];

  const usersRes = upsertById(existingUsers, mergedUsersInput);
  const restaurantsRes = upsertById(current.restaurants ?? [], desiredRestaurants);
  const dishesRes = upsertById(current.dishes ?? [], desiredDishes);
  const ordersRes = upsertById(current.orders ?? [], desiredOrders);
  const supportRes = upsertById(current.supportMessages ?? [], desiredSupport);

  const totalInserted =
    usersRes.inserted +
    restaurantsRes.inserted +
    dishesRes.inserted +
    ordersRes.inserted +
    supportRes.inserted;

  const nextSnapshot: SeedDatabaseSnapshot = {
    version: 1,
    users: usersRes.items,
    restaurants: restaurantsRes.items,
    dishes: dishesRes.items,
    orders: ordersRes.items,
    supportMessages: supportRes.items,
  };

  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, JSON.stringify(nextSnapshot, null, 2));

  return {
    path: fullPath,
    action: totalInserted > 0 ? 'seeded' : 'unchanged',
    counts: {
      users: nextSnapshot.users.length,
      restaurants: nextSnapshot.restaurants.length,
      dishes: nextSnapshot.dishes.length,
      orders: nextSnapshot.orders.length,
      supportMessages: nextSnapshot.supportMessages.length,
    },
  };
}

if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
  void runSeed().then((result) => {
    process.stdout.write(`${JSON.stringify(result)}\n`);
  });
}
