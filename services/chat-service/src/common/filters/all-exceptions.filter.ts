import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { config } from '../config';

/** Turns every error (HTTP, validation, Mongo duplicate key...) into one JSON error shape. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: any, host: ArgumentsHost) {
    if (host.getType() === 'ws') {
      // WebSocket errors are sent back to the client as an "exception" event
      const client = host.switchToWs().getClient();
      const message = exception?.getError?.() ?? exception?.getResponse?.()?.message ?? exception?.message ?? 'Error';
      client.emit('exception', { status: 'error', message });
      return;
    }
    if (host.getType() !== 'http') return;
    const ctx = host.switchToHttp();
    const res = ctx.getResponse();
    const req = ctx.getRequest();
    if (res.headersSent) return;

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as any;
      message = typeof body === 'string' ? body : (body.message ?? exception.message);
    } else if (exception?.code === 11000) {
      status = HttpStatus.CONFLICT;
      message = 'Duplicate value: this record already exists';
    } else if (exception?.name === 'CastError') {
      status = HttpStatus.BAD_REQUEST;
      message = 'Invalid id';
    } else {
      this.logger.error(exception?.message ?? exception, exception?.stack);
    }

    res.status(status).json({
      success: false,
      service: config.serviceName,
      error: { statusCode: status, message, path: req.originalUrl, timestamp: new Date().toISOString() },
    });
  }
}
