import { type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import type { Socket } from 'socket.io';
import { IS_PUBLIC } from '../../common/decorators/public.decorator.js';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    if (context.getType() === 'ws') {
      const client = context.switchToWs().getClient<Socket>();
      const data = client?.data as { user?: unknown } | undefined;
      return Boolean(data?.user);
    }

    return super.canActivate(context);
  }
}
