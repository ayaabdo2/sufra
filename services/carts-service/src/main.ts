import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureAndListen } from './common/bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await configureAndListen(app, 'Carts Service', 'Member 2 — shopping carts (one restaurant per cart), coupons and live price totals.');
}
bootstrap();
