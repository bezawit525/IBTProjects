import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { tap, type Observable } from 'rxjs';
import type { Request } from 'express';
import { getRequestId } from '../request-context.js';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(LoggingInterceptor.name);
  }

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== 'http') {
      return next.handle();
    }

    const req = ctx.switchToHttp().getRequest<Request>();
    const reqId = getRequestId() ?? (req as Request & { id?: string }).id ?? null;
    const started = Date.now();
    const handler = `${ctx.getClass().name}.${ctx.getHandler().name}`;
    this.logger.info(
      { reqId, method: req.method, url: req.url, handler },
      'request started',
    );
    return next.handle().pipe(
      tap({
        next: () =>
          this.logger.info(
            {
              reqId,
              method: req.method,
              url: req.url,
              handler,
              durationMs: Date.now() - started,
              outcome: 'ok',
            },
            'request completed',
          ),
        error: (error: unknown) =>
          this.logger.error(
            {
              reqId,
              method: req.method,
              url: req.url,
              handler,
              durationMs: Date.now() - started,
              outcome: error instanceof Error ? error.name : 'error',
            },
            'request failed',
          ),
      }),
    );
  }
}
