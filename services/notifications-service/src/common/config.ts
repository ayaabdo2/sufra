/**
 * Central configuration for notifications-service.
 * Every value comes from an environment variable (see .env.example) with a safe local default,
 * so the same build runs locally and on Render without code changes.
 */
export const config = {
  serviceName: 'notifications-service',
  port: Number(process.env.PORT ?? 4701),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017',
  dbName: process.env.DB_NAME ?? 'sufra_notifications',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-jwt-secret-change-me',
  internalKey: process.env.INTERNAL_API_KEY ?? 'dev-internal-key-change-me',
  httpTimeoutMs: Number(process.env.HTTP_TIMEOUT_MS ?? 20000),
};

/** Resolve the base URL of another microservice from env (e.g. MATCHES_SERVICE_URL). */
export function serviceUrl(envKey: string, localPort: number): string {
  return (process.env[envKey] ?? `http://127.0.0.1:${localPort}`).replace(/\/$/, '');
}
