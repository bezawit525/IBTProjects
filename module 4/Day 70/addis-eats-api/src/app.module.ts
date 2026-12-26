import {
  MiddlewareConsumer,
  Module,
  ValidationPipe,
  type NestModule,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ThrottlerModule } from '@nestjs/throttler';
import { HttpThrottlerGuard } from './common/guards/http-throttler.guard.js';
import { resolve } from 'node:path';
import { LoggerModule } from 'nestjs-pino';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';
import { ConfigModule, ConfigService } from './common/config.service.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor.js';
import { TimeoutInterceptor } from './common/interceptors/timeout.interceptor.js';
import { buildLoggerConfig } from './common/logger.config.js';
import { MailModule } from './common/mail/mail.module.js';
import { AiModule } from './common/ai/ai.module.js';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware.js';
import { StorageModule } from './common/storage/storage.module.js';
import { DishesModule } from './dishes/dishes.module.js';
import { HealthController } from './health/health.controller.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { QueueProducerModule, QueueWorkerModule } from './queue/queue.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { RestaurantsModule } from './restaurants/restaurants.module.js';
import { SupportModule } from './support/support.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule,
    StorageModule,
    MailModule,
    AiModule,
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    QueueProducerModule.register(),
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      providers: [],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => buildLoggerConfig(config),
    }),
    ServeStaticModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          rootPath: resolve(config.get('UPLOAD_DIR') ?? './uploads'),
          serveRoot: '/static',
        },
      ],
    }),
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 300 }]),
    UsersModule,
    AuthModule,
    RestaurantsModule,
    DishesModule,
    NotificationsModule,
    OrdersModule,
    SupportModule,
    ReportsModule,
    QueueWorkerModule.register(),
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: HttpThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TimeoutInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: false },
        stopAtFirstError: false,
      }),
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
