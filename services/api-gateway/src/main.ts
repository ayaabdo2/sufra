import 'reflect-metadata';
import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { rateLimiter, requestId } from './middleware';
import { buildProxies } from './proxy';
import { SERVICES, targetOf } from './registry';

async function bootstrap() {
  // bodyParser OFF: the gateway streams request bodies untouched to the services
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.enableCors({
    origin: true,
    credentials: true,
    exposedHeaders: ['X-Request-Id', 'X-Service', 'X-Response-Time', 'ETag', 'X-RateLimit-Remaining'],
  });
  app.use(requestId);
  app.use(rateLimiter(Number(process.env.RATE_LIMIT_PER_MINUTE ?? 600)));

  const proxies = buildProxies();
  for (const p of proxies) {
    app.use(p.http);
    if (p.ws) app.use(p.ws);
  }

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port, '0.0.0.0');

  // WebSocket upgrades (socket.io) are routed manually to the right service
  const server = app.getHttpServer();
  server.setMaxListeners(0); // one proxy per service registers listeners on the server
  server.on('upgrade', (req: any, socket: any, head: any) => {
    const match = proxies.find((p) => p.ws && p.service.wsPaths!.some((w) => req.url?.startsWith(w)));
    if (match?.ws?.upgrade) match.ws.upgrade(req, socket, head);
    else socket.destroy();
  });

  Logger.log(`API Gateway listening on :${port}`, 'Bootstrap');
  for (const s of SERVICES) Logger.log(`${s.prefixes.join(', ').padEnd(34)} -> ${targetOf(s)}`, 'Routes');
}
bootstrap();
