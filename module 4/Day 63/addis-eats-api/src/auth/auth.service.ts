import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '../common/config.service.js';
import type { User, UserDto } from '../users/user.types.js';
import { UsersService } from '../users/users.service.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { TokenPairDto } from './dto/token-pair.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<UserDto> {
    if (await this.users.findByEmail(dto.email)) {
      throw new ConflictException('Email already registered');
    }
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });
    return this.users.create({
      email: dto.email,
      passwordHash,
      roles: ['customer'],
    });
  }

  async login(dto: LoginDto): Promise<TokenPairDto> {
    const user = await this.users.findByEmail(dto.email);
    const ok = user && (await argon2.verify(user.passwordHash, dto.password));
    if (!ok) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.issueTokens(user);
  }

  async refresh(presented: string): Promise<TokenPairDto> {
    let decoded: { sub: number };
    try {
      decoded = await this.jwt.verifyAsync<{ sub: number }>(presented, {
        secret: this.config.getOrThrow('JWT_REFRESH_SECRET'),
        algorithms: ['HS256'],
        issuer: 'addis-eats',
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.users.findById(decoded.sub);
    const ok =
      user?.refreshHash && (await argon2.verify(user.refreshHash, presented));
    if (!ok || !user) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    return this.issueTokens(user);
  }

  async logout(userId: number): Promise<void> {
    await this.users.setRefreshHash(userId, null);
  }

  private async issueTokens(user: User): Promise<TokenPairDto> {
    const payload = {
      sub: user.id,
      email: user.email,
      roles: user.roles,
      ...(user.restaurantId !== undefined
        ? { restaurantId: user.restaurantId }
        : {}),
    };
    const accessExpiresIn = (this.config.get('JWT_ACCESS_EXPIRES_IN') ??
      '15m') as `${number}${'s' | 'm' | 'h' | 'd'}`;

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, {
        secret: this.config.getOrThrow('JWT_ACCESS_SECRET'),
        expiresIn: accessExpiresIn,
        issuer: 'addis-eats',
        algorithm: 'HS256',
      }),
      this.jwt.signAsync(
        { sub: user.id, jti: randomUUID() },
        {
          secret: this.config.getOrThrow('JWT_REFRESH_SECRET'),
          expiresIn: '7d',
          issuer: 'addis-eats',
          algorithm: 'HS256',
        },
      ),
    ]);

    const refreshHash = await argon2.hash(refreshToken, {
      type: argon2.argon2id,
    });
    await this.users.setRefreshHash(user.id, refreshHash);
    return { accessToken, refreshToken };
  }
}
