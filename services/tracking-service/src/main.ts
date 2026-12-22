import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureAndListen } from './common/bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await configureAndListen(app, 'Tracking Service', 'Member 4 — live courier positions on the map (real-time: WebSockets / socket.io at path /ws/tracking).');
}
bootstrap();
