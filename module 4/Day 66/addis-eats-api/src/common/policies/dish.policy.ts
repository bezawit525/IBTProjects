import { Injectable } from '@nestjs/common';
import type { Dish } from '../../dishes/dish.types.js';
import type { AuthUser } from '../decorators/current-user.decorator.js';

export type DishAction = 'edit' | 'manage';

@Injectable()
export class DishPolicy {
  can(user: AuthUser, action: DishAction, dish: Dish): boolean {
    if (user.roles.includes('staff')) return true;

    switch (action) {
      case 'edit':
      case 'manage':
        return (
          user.roles.includes('restaurant') &&
          user.restaurantId !== undefined &&
          dish.restaurantId === user.restaurantId
        );

      default: {
        const unreachable: never = action;
        return unreachable;
      }
    }
  }
}
