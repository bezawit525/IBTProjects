import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PinoLogger } from 'nestjs-pino';
import type { Order } from '../../orders/order.types.js';
import { OrdersService } from '../../orders/orders.service.js';
import type { AuthUser } from '../decorators/current-user.decorator.js';
import { POLICY_KEY } from '../decorators/check-policy.decorator.js';
import { OrderPolicy, type OrderAction } from '../policies/order.policy.js';

interface RequestWithOrder extends Request {
  user: AuthUser;
  order?: Order;
}

@Injectable()
export class OrderPolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly orders: OrdersService,
    private readonly policy: OrderPolicy,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(OrderPolicyGuard.name);
  }

  canActivate(ctx: ExecutionContext): boolean {
    const action = this.reflector.get<OrderAction | undefined>(
      POLICY_KEY,
      ctx.getHandler(),
    );
    if (!action) return true;

    const req = ctx.switchToHttp().getRequest<RequestWithOrder>();
    const id = Number(req.params.id);
    const order = this.orders.findOne(id);
    req.order = order;

    if (!this.policy.can(req.user, 'read', order)) {
      this.logger.warn(
        `403: user ${req.user.id} attempted ${action} on order ${id}`,
      );
      throw new NotFoundException(`Order ${id} not found`);
    }

    if (!this.policy.can(req.user, action, order)) {
      throw new ForbiddenException(
        `Action '${action}' is not allowed on order ${id}`,
      );
    }

    return true;
  }
}
