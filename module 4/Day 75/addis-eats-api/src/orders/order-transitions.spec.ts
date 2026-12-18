import 'reflect-metadata';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { PinoLogger } from 'nestjs-pino';
import type { AuthUser } from '../common/decorators/current-user.decorator.js';
import type { DishesService } from '../dishes/dishes.service.js';
import type { Dish } from '../dishes/dish.types.js';
import type { NotificationsQueuePort } from '../queue/queue.interface.js';
import { ORDER_STATUSES, TRANSITIONS } from './order-transitions.js';
import type { OrderStatus } from './order.types.js';
import { OrdersService } from './orders.service.js';

function mockLogger(): PinoLogger {
  return {
    setContext: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
  } as unknown as PinoLogger;
}

describe('Order Status Transition Matrix (25 pairs) & Price Snapshot', () => {
  const staff: AuthUser = { id: 5, email: 'staff@addiseats.et', roles: ['staff'] };
  const courier: AuthUser = { id: 3, email: 'courier@addiseats.et', roles: ['courier'] };
  const customer: AuthUser = { id: 1, email: 'almaz@example.et', roles: ['customer'] };
  const restaurant: AuthUser = {
    id: 4,
    email: 'restaurant@addiseats.et',
    roles: ['restaurant'],
    restaurantId: 1,
  };

  function makeService(menuRows?: Dish[]) {
    const rows: Dish[] = menuRows ?? [
      { id: 1, restaurantId: 1, name: 'Kitfo', priceSantim: 35000, available: true },
      { id: 2, restaurantId: 1, name: 'Shiro', priceSantim: 25000, available: true },
    ];
    const dishesSvc = {
      findManyIn: (ids: number[]) =>
        ids.map((id) => rows.find((d) => d.id === id)).filter((d): d is Dish => Boolean(d)),
    } as unknown as DishesService;
    const queue = {
      add: async () => ({ id: 'job-1' }),
    } as unknown as NotificationsQueuePort;
    return {
      rows,
      service: new OrdersService(mockLogger(), queue, new EventEmitter2(), dishesSvc),
    };
  }

  const legalPairs: Array<[OrderStatus, OrderStatus]> = [
    ['PENDING', 'PREPARING'],
    ['PENDING', 'CANCELLED'],
    ['PREPARING', 'ON_THE_WAY'],
    ['PREPARING', 'CANCELLED'],
    ['ON_THE_WAY', 'DELIVERED'],
    ['ON_THE_WAY', 'CANCELLED'],
  ];

  const allPairs = ORDER_STATUSES.flatMap((from) =>
    ORDER_STATUSES.map((to): [OrderStatus, OrderStatus] => [from, to]),
  );

  it.each(allPairs)(
    'transition %s -> %s matches TRANSITIONS table (6 allowed, 19 return 409)',
    (from, to) => {
      const { service } = makeService();
      const created = service.create(
        { area: 'Bole', lines: [{ dishId: 1, quantity: 1 }] },
        customer,
      );
      created.status = from;

      const rule = TRANSITIONS[from].find((t) => t.to === to);
      const isLegal = legalPairs.some(([f, t]) => f === from && t === to);
      expect(Boolean(rule)).toBe(isLegal);

      if (rule) {
        const actorRole = rule.roles[0];
        const actor: AuthUser =
          actorRole === 'restaurant'
            ? restaurant
            : actorRole === 'courier'
              ? courier
              : actorRole === 'customer'
                ? customer
                : staff;
        const updated = service.updateStatus(created.id, to, actor);
        expect(updated.status).toBe(to);
      } else {
        expect(() => service.updateStatus(created.id, to, staff)).toThrow(
          ConflictException,
        );
      }
    },
  );

  it('refuses a courier cancelling an ON_THE_WAY order (403) while allowing staff (200)', () => {
    const { service } = makeService();
    const order = service.create(
      { area: 'Bole', lines: [{ dishId: 1, quantity: 1 }] },
      customer,
    );
    order.status = 'ON_THE_WAY';

    expect(() => service.updateStatus(order.id, 'CANCELLED', courier)).toThrow(
      ForbiddenException,
    );
    expect(service.updateStatus(order.id, 'CANCELLED', staff).status).toBe('CANCELLED');
  });

  it('snapshots unitPriceSantim on OrderLine so later menu edits do not mutate historical totals', () => {
    const { rows, service } = makeService();
    const order = service.create(
      { area: 'Bole', lines: [{ dishId: 1, quantity: 2 }] },
      customer,
    );
    expect(order.lines[0].unitPriceSantim).toBe(35000);
    expect(order.totalSantim).toBe(70000);

    // Price increases after checkout
    rows[0].priceSantim = 99000;
    const saved = service.findOne(order.id);
    expect(saved.lines[0].unitPriceSantim).toBe(35000);
    expect(saved.totalSantim).toBe(70000);
  });
});
