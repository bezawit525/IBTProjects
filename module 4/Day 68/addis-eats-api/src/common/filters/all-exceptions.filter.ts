import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import { OrderNotFoundError } from '../errors/domain.errors.js';

interface BodyParserTooLargeError {
  type?: string;
  status?: number;
  statusCode?: number;
}

interface MulterLikeError {
  name?: string;
  code?: string;
  field?: string;
  message?: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(AllExceptionsFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') {
      throw exception;
    }
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | object = 'Internal server error';

    if (exception instanceof ThrottlerException) {
      status = HttpStatus.TOO_MANY_REQUESTS;
      message = 'Too many requests';
      const existingRetryAfter =
        res.getHeader('Retry-After') ??
        res.getHeader('Retry-After-strict') ??
        res.getHeader('Retry-After-default');
      res.setHeader(
        'Retry-After',
        existingRetryAfter ? String(existingRetryAfter) : '60',
      );
    } else if (this.isMulterError(exception)) {
      const m = exception as MulterLikeError;
      if (m.code === 'LIMIT_FILE_SIZE') {
        status = HttpStatus.PAYLOAD_TOO_LARGE;
        message = 'Uploaded file exceeds 2 MB limit';
      } else if (m.code === 'LIMIT_UNEXPECTED_FILE') {
        status = HttpStatus.BAD_REQUEST;
        message = `Unexpected upload field '${m.field ?? 'unknown'}'; expected 'file'`;
      } else {
        status = HttpStatus.BAD_REQUEST;
        message = m.message ?? 'Invalid multipart upload';
      }
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      message =
        typeof body === 'object' && body !== null && 'message' in body
          ? (body as { message: string | object }).message
          : exception.message;
    } else if (exception instanceof OrderNotFoundError) {
      status = HttpStatus.NOT_FOUND;
      message = exception.message;
    } else if (this.isPayloadTooLarge(exception)) {
      status = HttpStatus.PAYLOAD_TOO_LARGE;
      message = 'Payload too large';
    }

    if (status >= 500) {
      this.logger.error(
        {
          statusCode: status,
          method: req.method,
          url: req.url,
          error: exception instanceof Error ? exception.name : 'UnknownError',
        },
        'request failed unexpectedly',
      );
    }

    res.status(status).json({
      statusCode: status,
      message,
      path: req.url,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] ?? null,
    });
  }

  private isPayloadTooLarge(exception: unknown): boolean {
    if (typeof exception !== 'object' || exception === null) return false;
    const err = exception as BodyParserTooLargeError;
    return (
      err.type === 'entity.too.large' ||
      err.status === 413 ||
      err.statusCode === 413
    );
  }

  private isMulterError(exception: unknown): boolean {
    if (typeof exception !== 'object' || exception === null) return false;
    const err = exception as MulterLikeError;
    return err.name === 'MulterError' && typeof err.code === 'string';
  }
}
