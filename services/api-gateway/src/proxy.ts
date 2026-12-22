import { Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { createProxyMiddleware, RequestHandler } from 'http-proxy-middleware';
import { SERVICES, ServiceEntry, targetOf } from './registry';

const logger = new Logger('Proxy');

export interface BuiltProxy {
  service: ServiceEntry;
  http: RequestHandler;
  ws?: RequestHandler;
}

/**
 * Builds one reverse proxy per microservice.
 * - HTTP: plain requests, Server-Sent Events and long-polling all stream straight through (long timeouts).
 * - WS:   socket.io handshakes + upgrades for the chat and leaderboard services.
 * - Strips x-internal-key from public traffic so internal endpoints can only be reached service-to-service.
 */
export function buildProxies(): BuiltProxy[] {
  return SERVICES.map((service) => {
    const target = targetOf(service);
    const common = {
      target,
      changeOrigin: true,
      proxyTimeout: 10 * 60 * 1000, // SSE / long-poll connections stay open
      timeout: 10 * 60 * 1000,
      on: {
        proxyReq: (proxyReq: any, req: any) => {
          proxyReq.removeHeader('x-internal-key');
          proxyReq.setHeader('x-request-id', req.headers['x-request-id'] ?? '');
          proxyReq.setHeader('x-forwarded-by', 'sufra-gateway');
        },
        error: (err: Error, _req: any, res: any) => {
          logger.warn(`${service.name} unreachable: ${err.message}`);
          if (res && typeof res.status === 'function' && !res.headersSent) {
            (res as Response).status(502).json({
              success: false,
              service: 'api-gateway',
              error: { statusCode: 502, message: `${service.name} is unavailable (it may be waking up — retry in a few seconds)` },
            });
          } else if (res?.destroy) {
            res.destroy();
          }
        },
      },
    };
    const http = createProxyMiddleware<Request, Response>({ ...common, pathFilter: service.prefixes });
    const ws = service.wsPaths
      ? createProxyMiddleware<Request, Response>({ ...common, pathFilter: service.wsPaths, ws: true })
      : undefined;
    return { service, http, ws };
  });
}
