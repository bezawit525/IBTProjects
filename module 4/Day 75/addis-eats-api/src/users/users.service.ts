import { Inject, Injectable } from '@nestjs/common';
import { USER_REPOSITORY, type UserRepository } from './users.repository.js';
import {
  toUserDto,
  type CreateUserInput,
  type User,
  type UserDto,
} from './user.types.js';

@Injectable()
export class UsersService {
  constructor(@Inject(USER_REPOSITORY) private readonly repo: UserRepository) {}

  findByEmail(email: string): Promise<User | undefined> {
    return this.repo.findByEmail(email);
  }

  findById(id: number): Promise<User | undefined> {
    return this.repo.findById(id);
  }

  async create(input: CreateUserInput): Promise<UserDto> {
    const created = await this.repo.create({
      email: input.email,
      passwordHash: input.passwordHash,
      roles: input.roles,
    });
    return toUserDto(created);
  }

  setRefreshHash(userId: number, refreshHash: string | null): Promise<void> {
    return this.repo.setRefreshHash(userId, refreshHash);
  }
}
