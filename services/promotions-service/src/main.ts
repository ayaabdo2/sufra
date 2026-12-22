import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureAndListen } from './common/bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await configureAndListen(app, 'Promotions Service', 'Member 7 — offers and coupon codes: validation, redemption limits and flash deals pushed as live notifications.');
}
bootstrap();
