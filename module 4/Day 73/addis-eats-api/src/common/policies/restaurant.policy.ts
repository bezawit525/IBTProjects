import { Injectable } from '@nestjs/common';
import type { Restaurant } from '../../restaurants/restaurant.types.js';
import type { AuthUser } from '../decorators/current-user.decorator.js';

export type RestaurantAction = 'manage';

@Injectable()
export class RestaurantPolicy {
  can(
    user: AuthUser,
    action: RestaurantAction,
    restaurant: Restaurant,
  ): boolean {
    if (user.roles.includes('staff')) return true;

    switch (action) {
      case 'manage':
        return (
          user.roles.includes('restaurant') &&
          user.restaurantId !== undefined &&
          restaurant.id === user.restaurantId
        );

      default: {
        const unreachable: never = action;
        return unreachable;
      }
    }
  }
}
