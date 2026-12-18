import { ApiProperty } from '@nestjs/swagger';
import type { Role } from '../common/decorators/roles.decorator.js';

export interface User {
  readonly id: number;
  email: string;
  passwordHash: string;
  roles: Role[];
  restaurantId?: number;
  refreshHash?: string | null;
}

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  roles: Role[];
  restaurantId?: number;
}

export class UserDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'almaz@example.et' })
  email!: string;

  @ApiProperty({ example: ['customer'], isArray: true })
  roles!: Role[];

  @ApiProperty({ required: false, example: 1 })
  restaurantId?: number;
}

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    email: user.email,
    roles: [...user.roles],
    ...(user.restaurantId !== undefined
      ? { restaurantId: user.restaurantId }
      : {}),
  };
}
