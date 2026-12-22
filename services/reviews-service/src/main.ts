import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureAndListen } from './common/bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await configureAndListen(app, 'Reviews Service', 'Member 5 — verified reviews, helpful votes and restaurant replies (real-time: HTTP short polling with ETag/304).');
}
bootstrap();
