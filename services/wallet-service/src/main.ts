import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureAndListen } from './common/bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  await configureAndListen(app, 'Wallet Service', 'Member 3 — customer wallets, top-ups (via payment webhooks), atomic debits for orders and refunds.');
}
bootstrap();
