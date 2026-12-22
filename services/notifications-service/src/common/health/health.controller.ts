import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import { Connection } from 'mongoose';
import { config } from '../config';

const DB_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

/** GET /health — used by Render health checks and by the gateway's /api/status page. */
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Get()
  check() {
    return {
      status: 'ok',
      service: config.serviceName,
      database: { name: config.dbName, state: DB_STATES[this.connection.readyState] ?? 'unknown' },
      uptimeSeconds: Math.round(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
    };
  }
}
