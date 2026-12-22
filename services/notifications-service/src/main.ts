import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureAndListen } from './common/bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await configureAndListen(
    app,
    'Notifications Service',
    'Member 7 — in-app notification centre fed by every other service (real-time: Server-Sent Events per user).',
  );
}
bootstrap();
