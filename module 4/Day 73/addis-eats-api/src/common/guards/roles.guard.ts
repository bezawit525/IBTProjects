import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WsException } from '@nestjs/websockets';
import type { Request } from 'express';
import type { Socket } from 'socket.io';
import { ROLES_KEY, type Role } from '../decorators/roles.decorator.js';

interface RequestWithUser extends Request {
  user?: { roles?: string[] };
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required?.length) return true;

    if (ctx.getType() === 'ws') {
      const client = ctx.switchToWs().getClient<Socket>();
      const user = (client?.data as { user?: { roles?: string[] } } | undefined)
        ?.user;
      const ok = required.some((role) => user?.roles?.includes(role));
      if (!ok) {
        throw new WsException('Insufficient role');
      }
      return true;
    }

    const user = ctx.switchToHttp().getRequest<RequestWithUser>().user;
    const ok = required.some((role) => user?.roles?.includes(role));
    if (!ok) {
      throw new ForbiddenException('Insufficient role');
    }
    return true;
  }
}
