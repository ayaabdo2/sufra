import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureAndListen } from './common/bootstrap';

async function bootstrap() {
  // rawBody: card payments are confirmed by a signed webhook from the Payments Service
  const app = await NestFactory.create(AppModule, { rawBody: true });
  await configureAndListen(app, 'Orders Service', 'Member 2 — checkout, kitchen workflow and live order tracking (real-time: HTTP long polling).');
}
bootstrap();
