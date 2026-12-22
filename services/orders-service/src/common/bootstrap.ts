import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { config } from './config';
import { AllExceptionsFilter } from './filters/all-exceptions.filter';
import { LoggingInterceptor } from './interceptors/logging.interceptor';
import { ResponseEnvelopeInterceptor } from './interceptors/response-envelope.interceptor';

/** Shared startup wiring: CORS, /api prefix, global ValidationPipe, filters, interceptors, Swagger at /docs. */
export async function configureAndListen(app: INestApplication, title: string, description: string) {
  app.enableCors({ origin: true, credentials: true });
  app.setGlobalPrefix('api', { exclude: ['health'] });
  // PIPE (global): validates every DTO with class-validator and strips unknown fields
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  // INTERCEPTORS (global): logging/timing + response envelope
  app.useGlobalInterceptors(new LoggingInterceptor(), new ResponseEnvelopeInterceptor(app.get(Reflector)));

  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle(title).setDescription(description).setVersion('1.0').addBearerAuth().build(),
  );
  SwaggerModule.setup('docs', app, doc);

  app.enableShutdownHooks();
  await app.listen(config.port, '0.0.0.0');
  Logger.log(`${config.serviceName} listening on :${config.port}  (db: ${config.dbName}, docs: /docs)`, 'Bootstrap');
}
