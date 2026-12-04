import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Dish } from '../../dishes/dish.types.js';
import { DishesService } from '../../dishes/dishes.service.js';
import type { AuthUser } from '../decorators/current-user.decorator.js';
import { DISH_POLICY_KEY } from '../decorators/check-policy.decorator.js';
import { DishPolicy, type DishAction } from '../policies/dish.policy.js';

interface RequestWithDish extends Request {
  user: AuthUser;
  dish?: Dish;
}

@Injectable()
export class DishPolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly dishes: DishesService,
    private readonly policy: DishPolicy,
  ) {}

  canActivate(ctx: ExecutionContext): boolean {
    const action = this.reflector.get<DishAction | undefined>(
      DISH_POLICY_KEY,
      ctx.getHandler(),
    );
    if (!action) return true;

    const req = ctx.switchToHttp().getRequest<RequestWithDish>();
    const id = Number(req.params.id);
    const dish = this.dishes.findRawOne(id);
    req.dish = dish;

    if (!this.policy.can(req.user, action, dish)) {
      throw new ForbiddenException(
        `Restaurant may only modify dishes on its own menu`,
      );
    }

    return true;
  }
}
