import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Dish } from '../../dishes/dish.types.js';
import type { Order } from '../../orders/order.types.js';
import type { Restaurant } from '../../restaurants/restaurant.types.js';
import type { DishAction } from '../policies/dish.policy.js';
import type { OrderAction } from '../policies/order.policy.js';
import type { RestaurantAction } from '../policies/restaurant.policy.js';

export const POLICY_KEY = 'policy_action';
export const DISH_POLICY_KEY = 'dish_policy_action';
export const RESTAURANT_POLICY_KEY = 'restaurant_policy_action';

export const CheckPolicy = (action: OrderAction) =>
  SetMetadata(POLICY_KEY, action);

export const CheckDishPolicy = (action: DishAction) =>
  SetMetadata(DISH_POLICY_KEY, action);

export const CheckRestaurantPolicy = (action: RestaurantAction) =>
  SetMetadata(RESTAURANT_POLICY_KEY, action);

export const CurrentOrder = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Order => {
    const req = ctx.switchToHttp().getRequest<Request & { order: Order }>();
    return req.order;
  },
);

export const CurrentDish = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Dish => {
    const req = ctx.switchToHttp().getRequest<Request & { dish: Dish }>();
    return req.dish;
  },
);

export const CurrentRestaurant = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Restaurant => {
    const req = ctx
      .switchToHttp()
      .getRequest<Request & { restaurant: Restaurant }>();
    return req.restaurant;
  },
);
