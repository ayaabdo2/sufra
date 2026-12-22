import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureAndListen } from './common/bootstrap';

async function bootstrap() {
  // rawBody: incoming provider webhooks are verified against the exact bytes that were signed
  const app = await NestFactory.create(AppModule, { rawBody: true });
  await configureAndListen(
    app,
    'Payments Service',
    'Member 3 — payment intents, MockPay sandbox provider, signed webhooks with retries (real-time: Webhooks).',
  );
}
bootstrap();
