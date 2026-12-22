// Single list of all backend apps (used by dev.mjs)
export const SERVICES = [
  { name: 'api-gateway', port: 4000, member: 'Shared' },
  { name: 'auth-service', port: 4001, member: 'Shared' },
  { name: 'restaurants-service', port: 4101, member: 'Member 1' },
  { name: 'menus-service', port: 4102, member: 'Member 1' },
  { name: 'carts-service', port: 4201, member: 'Member 2' },
  { name: 'orders-service', port: 4202, member: 'Member 2' },
  { name: 'payments-service', port: 4301, member: 'Member 3' },
  { name: 'wallet-service', port: 4302, member: 'Member 3' },
  { name: 'delivery-service', port: 4401, member: 'Member 4' },
  { name: 'tracking-service', port: 4402, member: 'Member 4' },
  { name: 'reviews-service', port: 4501, member: 'Member 5' },
  { name: 'ratings-service', port: 4502, member: 'Member 5' },
  { name: 'support-service', port: 4601, member: 'Member 6' },
  { name: 'chat-service', port: 4602, member: 'Member 6' },
  { name: 'notifications-service', port: 4701, member: 'Member 7' },
  { name: 'promotions-service', port: 4702, member: 'Member 7' },
];
