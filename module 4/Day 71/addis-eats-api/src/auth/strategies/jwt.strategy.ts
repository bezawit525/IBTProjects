import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '../../common/config.service.js';
import type { AuthUser } from '../../common/decorators/current-user.decorator.js';
import type { Role } from '../../common/decorators/roles.decorator.js';

export interface JwtPayload {
  sub: number;
  email: string;
  roles: Role[];
  restaurantId?: number;
  iat?: number;
  exp?: number;
  iss?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.getOrThrow('JWT_ACCESS_SECRET'),
      algorithms: ['HS256'],
      issuer: 'addis-eats',
    });
  }

  validate(payload: JwtPayload): AuthUser {
    return {
      id: payload.sub,
      email: payload.email,
      roles: payload.roles,
      ...(payload.restaurantId !== undefined
        ? { restaurantId: payload.restaurantId }
        : {}),
    };
  }
}
