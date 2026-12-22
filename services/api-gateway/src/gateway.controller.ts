import { Controller, Get } from '@nestjs/common';
import { SERVICES, targetOf } from './registry';

const started = new Date();

@Controller()
export class GatewayController {
  @Get()
  root() {
    return {
      name: 'Sufra API Gateway',
      startedAt: started.toISOString(),
      endpoints: { status: '/api/status', routes: '/api/routes' },
    };
  }

  /** Route table: which public path goes to which microservice. */
  @Get('api/routes')
  routes() {
    return SERVICES.map((s) => ({ service: s.name, member: s.member, prefixes: s.prefixes, ws: s.wsPaths ?? [], realtime: s.realtime ?? null }));
  }

  /**
   * Live health of the whole system: pings every service's /health in parallel.
   * Also used to "wake up" free-tier instances before the discussion.
   */
  @Get('api/status')
  async status() {
    const results = await Promise.all(
      SERVICES.map(async (s) => {
        const t0 = Date.now();
        try {
          const res = await fetch(`${targetOf(s)}/health`, { signal: AbortSignal.timeout(60_000) });
          const body: any = await res.json().catch(() => null);
          const health = body?.data ?? body;
          return { service: s.name, member: s.member, realtime: s.realtime ?? null, up: res.ok, latencyMs: Date.now() - t0, database: health?.database ?? null, uptimeSeconds: health?.uptimeSeconds ?? null };
        } catch (e: any) {
          return { service: s.name, member: s.member, realtime: s.realtime ?? null, up: false, latencyMs: Date.now() - t0, error: e?.name ?? 'error' };
        }
      }),
    );
    const up = results.filter((r) => r.up).length;
    return { success: true, service: 'api-gateway', data: { healthy: up === results.length, up, total: results.length, gatewayUptimeSeconds: Math.round(process.uptime()), services: results } };
  }

  @Get('health')
  health() {
    return { status: 'ok', service: 'api-gateway', uptimeSeconds: Math.round(process.uptime()) };
  }
}
