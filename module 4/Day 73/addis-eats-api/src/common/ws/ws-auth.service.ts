import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Socket } from 'socket.io';
import type { JwtPayload } from '../../auth/strategies/jwt.strategy.js';
import { ConfigService } from '../config.service.js';
import type { AuthUser } from '../decorators/current-user.decorator.js';

@Injectable()
export class WsAuthService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async fromHandshake(client: Socket): Promise<AuthUser | null> {
    const auth = client.handshake.auth as { token?: unknown } | undefined;
    const token = typeof auth?.token === 'string' ? auth.token : undefined;
    if (!token) {
      return null;
    }

    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: this.config.getOrThrow('JWT_ACCESS_SECRET'),
        algorithms: ['HS256'],
        issuer: 'addis-eats',
      });
      return {
        id: payload.sub,
        email: payload.email,
        roles: payload.roles,
        ...(payload.restaurantId !== undefined
          ? { restaurantId: payload.restaurantId }
          : {}),
      };
    } catch {
      return null;
    }
  }
}
