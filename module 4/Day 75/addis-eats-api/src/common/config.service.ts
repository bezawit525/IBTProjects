import { Global, Injectable, Module, Optional, type OnModuleInit } from '@nestjs/common';
import {
  ConfigModule as NestConfigModule,
  ConfigService as NestConfigService,
} from '@nestjs/config';
import Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),
  PORT: Joi.number().integer().min(1).max(65535).default(3000),
  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  JWT_REFRESH_SECRET: Joi.string().min(16).required(),
  CORS_ORIGINS: Joi.string().default(
    'https://addiseats.et,https://kitchen.addiseats.et',
  ),
  WEB_ORIGIN: Joi.string().default('https://addiseats.et'),
  UPLOAD_DIR: Joi.string().default('./uploads'),
  MAIL_TMP_DIR: Joi.string().default('./tmp/mail'),
  MAIL_FROM: Joi.string().default('orders@addiseats.et'),
  APP_URL: Joi.string().default('https://addiseats.et'),
  SMTP_HOST: Joi.string().allow('').optional(),
  SMTP_PORT: Joi.number().integer().default(465),
  SMTP_USER: Joi.string().allow('').optional(),
  SMTP_PASS: Joi.string().allow('').optional(),
  REDIS_URL: Joi.string().allow('').optional(),
  AI_DRIVER: Joi.string().valid('fake', 'openai').default('fake'),
  OPENAI_API_KEY: Joi.string().allow('').optional(),
  OPENAI_MODEL: Joi.string().default('gpt-4o-mini'),
  LOG_LEVEL: Joi.string()
    .valid('fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent')
    .default('info'),
  QUEUE_BACKOFF_BASE_MS: Joi.number().integer().min(1).optional(),
  QUEUE_SNAPSHOT_PATH: Joi.string().allow('').optional(),
  MAIL_DRIVER: Joi.string().allow('').optional(),
}).custom((doc: Record<string, unknown>, helpers) => {
  if (doc.AI_DRIVER === 'openai' && !doc.OPENAI_API_KEY) {
    return helpers.message({
      custom: 'OPENAI_API_KEY is required when AI_DRIVER is set to openai',
    });
  }
  return doc;
});

export function readBootstrapEnv(key: string): string | undefined {
  return process.env[key];
}

@Injectable()
export class ConfigService {
  private readonly overrides: Record<string, string | undefined>;

  constructor(
    @Optional() private readonly nestConfig?: NestConfigService,
    overrides?: Record<string, string | undefined>,
  ) {
    this.overrides = overrides ?? {};
  }

  get(key: string): string | undefined {
    if (key in this.overrides) {
      return this.overrides[key];
    }
    if (this.nestConfig) {
      const val = this.nestConfig.get<unknown>(key);
      if (
        typeof val === 'string' ||
        typeof val === 'number' ||
        typeof val === 'boolean'
      ) {
        return String(val);
      }
    }
    return process.env[key];
  }

  getOrThrow(key: string): string {
    const value = this.get(key);
    if (!value) {
      throw new Error(`Missing required environment variable: ${key}`);
    }
    return value;
  }
}

@Global()
@Module({
  imports: [NestConfigModule.forRoot({ isGlobal: true })],
  providers: [
    {
      provide: ConfigService,
      inject: [NestConfigService],
      useFactory: (nestConfig: NestConfigService) => new ConfigService(nestConfig),
    },
  ],
  exports: [NestConfigModule, ConfigService],
})
export class ConfigModule implements OnModuleInit {
  constructor(private readonly nestConfig: NestConfigService) {}

  onModuleInit(): void {
    const snapshot: Record<string, unknown> = { ...process.env };
    for (const key of Object.keys(envValidationSchema.describe().keys as Record<string, unknown>)) {
      const val = this.nestConfig.get<unknown>(key);
      if (val !== undefined) {
        snapshot[key] = val;
      }
    }
    const { error, value } = envValidationSchema.validate(snapshot, {
      abortEarly: false,
      allowUnknown: true,
    });
    if (error) {
      throw new Error(`Config validation error: ${error.message}`);
    }
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (
        process.env[k] === undefined &&
        (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') &&
        v !== ''
      ) {
        process.env[k] = String(v);
      }
    }
  }
}
