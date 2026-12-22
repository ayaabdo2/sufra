/**
 * Service registry — the single place where the gateway learns where every microservice lives.
 * Locally the URLs default to 127.0.0.1:<port>; online they come from env vars (set in render.yaml).
 */
export interface ServiceEntry {
  name: string;
  member: string; // owner (team member) — shown on the /system page
  envKey: string;
  localPort: number;
  prefixes: string[]; // public paths routed to this service
  wsPaths?: string[]; // WebSocket (socket.io) paths routed to this service
  realtime?: string;
}

export const SERVICES: ServiceEntry[] = [
  { name: 'auth-service', member: 'Shared', envKey: 'AUTH_SERVICE_URL', localPort: 4001, prefixes: ['/api/auth', '/api/users'] },
  { name: 'restaurants-service', member: 'Member 1', envKey: 'RESTAURANTS_SERVICE_URL', localPort: 4101, prefixes: ['/api/restaurants'], realtime: 'SSE — live restaurant status' },
  { name: 'menus-service', member: 'Member 1', envKey: 'MENUS_SERVICE_URL', localPort: 4102, prefixes: ['/api/menus'] },
  { name: 'carts-service', member: 'Member 2', envKey: 'CARTS_SERVICE_URL', localPort: 4201, prefixes: ['/api/carts'] },
  { name: 'orders-service', member: 'Member 2', envKey: 'ORDERS_SERVICE_URL', localPort: 4202, prefixes: ['/api/orders'], realtime: 'Long polling — order tracker & kitchen' },
  { name: 'payments-service', member: 'Member 3', envKey: 'PAYMENTS_SERVICE_URL', localPort: 4301, prefixes: ['/api/payments'], realtime: 'Webhooks — signed payment events' },
  { name: 'wallet-service', member: 'Member 3', envKey: 'WALLET_SERVICE_URL', localPort: 4302, prefixes: ['/api/wallets'] },
  { name: 'delivery-service', member: 'Member 4', envKey: 'DELIVERY_SERVICE_URL', localPort: 4401, prefixes: ['/api/delivery'] },
  { name: 'tracking-service', member: 'Member 4', envKey: 'TRACKING_SERVICE_URL', localPort: 4402, prefixes: ['/api/tracking'], wsPaths: ['/ws/tracking'], realtime: 'WebSockets — live courier map' },
  { name: 'reviews-service', member: 'Member 5', envKey: 'REVIEWS_SERVICE_URL', localPort: 4501, prefixes: ['/api/reviews'], realtime: 'Short polling — live reviews feed' },
  { name: 'ratings-service', member: 'Member 5', envKey: 'RATINGS_SERVICE_URL', localPort: 4502, prefixes: ['/api/ratings'] },
  { name: 'support-service', member: 'Member 6', envKey: 'SUPPORT_SERVICE_URL', localPort: 4601, prefixes: ['/api/support'] },
  { name: 'chat-service', member: 'Member 6', envKey: 'CHAT_SERVICE_URL', localPort: 4602, prefixes: ['/api/chat'], wsPaths: ['/ws/support'], realtime: 'WebSockets — support chat' },
  { name: 'notifications-service', member: 'Member 7', envKey: 'NOTIFICATIONS_SERVICE_URL', localPort: 4701, prefixes: ['/api/notifications'], realtime: 'SSE — notification stream' },
  { name: 'promotions-service', member: 'Member 7', envKey: 'PROMOTIONS_SERVICE_URL', localPort: 4702, prefixes: ['/api/promotions'] },
];

export function targetOf(s: ServiceEntry): string {
  return (process.env[s.envKey] ?? `http://127.0.0.1:${s.localPort}`).replace(/\/$/, '');
}
