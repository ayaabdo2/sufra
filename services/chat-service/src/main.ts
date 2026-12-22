import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureAndListen } from './common/bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await configureAndListen(app, 'Support Chat Service', 'Member 6 — live chat between customers and support agents (real-time: WebSockets / socket.io at path /ws/support).');
}
bootstrap();
