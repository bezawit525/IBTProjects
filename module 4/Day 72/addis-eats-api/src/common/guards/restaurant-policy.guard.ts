import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Restaurant } from '../../restaurants/restaurant.types.js';
import { RestaurantsService } from '../../restaurants/restaurants.service.js';
import type { AuthUser } from '../decorators/current-user.decorator.js';
import { RESTAURANT_POLICY_KEY } from '../decorators/check-policy.decorator.js';
import {
  RestaurantPolicy,
  type RestaurantAction,
} from '../policies/restaurant.policy.js';

interface RequestWithRestaurant extends Request {
  user: AuthUser;
  restaurant?: Restaurant;
}

@Injectable()
export class RestaurantPolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly restaurants: RestaurantsService,
    private readonly policy: RestaurantPolicy,
  ) {}

  canActivate(ctx: ExecutionContext): boolean {
    const action = this.reflector.get<RestaurantAction | undefined>(
      RESTAURANT_POLICY_KEY,
      ctx.getHandler(),
    );
    if (!action) return true;

    const req = ctx.switchToHttp().getRequest<RequestWithRestaurant>();
    const id = Number(req.params.id);
    const restaurant = this.restaurants.findRawOne(id);
    req.restaurant = restaurant;

    if (!this.policy.can(req.user, action, restaurant)) {
      throw new ForbiddenException(
        'Restaurant may only manage its own profile and images',
      );
    }

    return true;
  }
}
