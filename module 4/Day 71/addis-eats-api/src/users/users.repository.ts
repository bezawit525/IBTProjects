import { Injectable, type OnModuleInit } from '@nestjs/common';
import * as argon2 from 'argon2';
import type { CreateUserInput, User } from './user.types.js';
import { USER_SEED_SPECS } from './users.seed.js';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface UserRepository {
  findByEmail(email: string): Promise<User | undefined>;
  findById(id: number): Promise<User | undefined>;
  create(input: CreateUserInput): Promise<User>;
  setRefreshHash(userId: number, refreshHash: string | null): Promise<void>;
  all(): Promise<User[]>;
}

@Injectable()
export class InMemoryUserRepository implements UserRepository, OnModuleInit {
  private readonly rows = new Map<number, User>();
  private nextId = 1;
  private seeded = false;

  async onModuleInit(): Promise<void> {
    await this.ensureSeeded();
  }

  async ensureSeeded(): Promise<void> {
    if (this.seeded) return;
    this.seeded = true;
    for (const spec of USER_SEED_SPECS) {
      const passwordHash = await argon2.hash(spec.password, {
        type: argon2.argon2id,
      });
      this.rows.set(spec.id, {
        id: spec.id,
        email: spec.email.toLowerCase(),
        passwordHash,
        roles: [...spec.roles],
        restaurantId: spec.restaurantId,
        refreshHash: null,
      });
      if (spec.id >= this.nextId) {
        this.nextId = spec.id + 1;
      }
    }
  }

  async findByEmail(email: string): Promise<User | undefined> {
    await this.ensureSeeded();
    const normalized = email.trim().toLowerCase();
    for (const user of this.rows.values()) {
      if (user.email === normalized) return user;
    }
    return undefined;
  }

  async findById(id: number): Promise<User | undefined> {
    await this.ensureSeeded();
    return this.rows.get(id);
  }

  async create(input: CreateUserInput): Promise<User> {
    await this.ensureSeeded();
    const user: User = {
      id: this.nextId++,
      email: input.email.trim().toLowerCase(),
      passwordHash: input.passwordHash,
      roles: [...input.roles],
      restaurantId: input.restaurantId,
      refreshHash: null,
    };
    this.rows.set(user.id, user);
    return user;
  }

  async setRefreshHash(
    userId: number,
    refreshHash: string | null,
  ): Promise<void> {
    await this.ensureSeeded();
    const existing = this.rows.get(userId);
    if (!existing) return;
    this.rows.set(userId, { ...existing, refreshHash });
  }

  async all(): Promise<User[]> {
    await this.ensureSeeded();
    return [...this.rows.values()];
  }
}
