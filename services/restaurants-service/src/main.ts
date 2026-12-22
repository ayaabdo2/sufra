import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureAndListen } from './common/bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await configureAndListen(app, 'Restaurants Service', 'Member 1 — restaurants, live status (open / busy / closed) and ETA (real-time: Server-Sent Events).');
}
bootstrap();
