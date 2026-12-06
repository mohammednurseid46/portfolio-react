import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const request = host.switchToHttp().getRequest<Request>();
    let status = exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse = exception instanceof HttpException ? exception.getResponse() : null;
    let message = typeof exceptionResponse === 'object' && exceptionResponse !== null
      ? (exceptionResponse as { message?: string | string[] }).message
      : typeof exceptionResponse === 'string' ? exceptionResponse : 'Internal server error';

    if (exception instanceof Prisma.PrismaClientKnownRequestError && exception.code === 'P2002') {
      status = HttpStatus.CONFLICT;
      this.logger.warn(
        `Prisma unique constraint violation for ${request.method} ${request.url}\n${exception.stack ?? exception.message}`,
      );
      const target = exception.meta?.target;
      const fields = Array.isArray(target) ? target.map(String) : [String(target ?? '')];
      message = fields.some(field => field.toLowerCase().includes('title'))
        ? 'A record with this title already exists.'
        : fields.some(field => field.toLowerCase().includes('username'))
          ? 'This username is already in use.'
          : 'A record with one or more of these unique values already exists.';
    } else if (exception instanceof Prisma.PrismaClientValidationError) {
      status = HttpStatus.BAD_REQUEST;
      message = 'The submitted data is invalid. Check the required fields and their types.';
    }

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const stack = exception instanceof Error ? exception.stack : String(exception);
      this.logger.error(`Unhandled ${status} for ${request.method} ${request.url}`, stack);
    }

    response.status(status).json({
      statusCode: status,
      message: message || 'Request failed',
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
