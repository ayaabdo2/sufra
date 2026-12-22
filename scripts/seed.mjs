#!/usr/bin/env node
/**
 * Demo data THROUGH THE API GATEWAY (so it exercises every integration):
 *   npm run seed                                             # local
 *   GATEWAY_URL=https://<gateway>.onrender.com npm run seed   # online
 * Creates customers, wallet top-ups (MockPay webhooks), delivered orders with reviews (-> ratings),
 * orders waiting in the kitchen, support tickets with a refund, and an announcement.
 */
import { io } from 'socket.io-client';
import { account, api, call, fillCart, GW, login, sleep, topUp } from './lib.mjs';

const log = (...a) => console.log('•', ...a);
const CUSTOMERS = [['Youssef Adel', 'Zamalek'], ['Mariam Samir', 'Maadi'], ['Omar Fathy', 'Dokki'], ['Nour Hassan', 'Heliopolis'], ['Karim Nabil', 'Nasr City'], ['Salma Ashraf', 'New Cairo'], ['Hana Mansour', 'Garden City'], ['Ali Rashad', 'Downtown']];
const REVIEWS = [
  [5, 5, 5, 'Hot, generous and on time. The best in the area.', ['hot & fresh', 'fast delivery']],
  [5, 5, 4, 'Exactly like eating at the restaurant.', ['generous portion']],
  [4, 5, 3, 'Food was great, delivery took a bit longer than the estimate.', ['generous portion']],
  [4, 4, 5, 'Very well packed, nothing spilled.', ['well packed']],
  [3, 3, 4, 'Good but the portion was smaller than last time.', ['great value']],
  [5, 4, 5, 'The courier was super polite and fast.', ['fast delivery']],
  [2, 2, 3, 'Arrived a little cold.', ['arrived cold']],
  [5, 5, 5, 'Ordering again tomorrow!', ['hot & fresh', 'great value']],
];

(async () => {
  console.log(`\nSeeding Sufra via ${GW}\n`);
  const status = await api('/api/status').catch(() => null);
  if (status) log(`system: ${status.up}/${status.total} services up`);
  const admin = (await login(process.env.ADMIN_EMAIL ?? 'admin@sufra.app', process.env.ADMIN_PASSWORD ?? 'Admin@123')).accessToken;
  const staff = (await login('staff@sufra.app', 'Staff@123')).accessToken;
  const demo = await login('customer@sufra.app', 'Customer@123');

  const existing = await api('/api/orders/stats/popular');
  if (existing.ordersThisWeek >= 10) {
    log('demo orders already exist — skipping (delete the databases to reseed from scratch)');
    process.exit(0);
  }

  const restaurants = await api('/api/restaurants');
  const slugs = restaurants.map((r) => r.slug);
  const customers = [];
  for (const [i, [name, area]] of CUSTOMERS.entries()) customers.push({ ...(await account(name, `user${i + 1}@sufra.app`, 'Customer@123', area)), area });
  customers.push({ ...demo, area: 'Maadi' });
  for (const c of customers) await topUp(c.accessToken, 2000);
  await sleep(3500); // top-ups are credited by webhook
  log(`${customers.length} customers with topped-up wallets (password Customer@123)`);

  // delivered orders + reviews (-> ratings -> restaurants)
  let n = 0;
  for (const [ci, c] of customers.slice(0, 8).entries()) {
    for (let k = 0; k < 3; k++) {
      const slug = slugs[(ci * 3 + k) % slugs.length];
      await fillCart(c.accessToken, slug, k);
      const { order } = await api('/api/orders', { method: 'POST', token: c.accessToken, body: { paymentMethod: 'wallet', area: c.area, address: `${10 + k} Street ${ci + 1}` } });
      for (const s of ['accepted', 'preparing', 'ready']) await api(`/api/orders/${order.id}/status`, { method: 'PATCH', token: staff, body: { status: s } });
      await api(`/api/delivery/jobs/order/${order.id}/complete`, { method: 'POST', token: admin });
      const [stars, food, delivery, comment, tags] = REVIEWS[(ci + k * 3) % REVIEWS.length];
      await api('/api/reviews', { method: 'POST', token: c.accessToken, body: { orderId: order.id, stars, food, delivery, comment, tags } });
      n++;
    }
  }
  log(`${n} delivered orders, each reviewed (ratings + restaurant averages updated)`);

  // a restaurant reply
  const feed = await api('/api/reviews/restaurant/koshary-corner');
  if (feed.reviews?.[0]) await api(`/api/reviews/${feed.reviews[0].id}/reply`, { method: 'POST', token: staff, body: { text: 'Thank you! Extra crispy onions next time 😉' } });

  // the demo customer: one delivered order (reviewable later) + one waiting in the kitchen
  await fillCart(demo.accessToken, 'koshary-corner');
  await api('/api/carts/me/coupon', { method: 'PUT', token: demo.accessToken, body: { code: 'KOSHARY10' } }).catch(() => undefined);
  const first = (await api('/api/orders', { method: 'POST', token: demo.accessToken, body: { paymentMethod: 'wallet', area: 'Maadi', address: '14 Road 9, 3rd floor' } })).order;
  for (const s of ['accepted', 'preparing', 'ready']) await api(`/api/orders/${first.id}/status`, { method: 'PATCH', token: staff, body: { status: s } });
  await api(`/api/delivery/jobs/order/${first.id}/complete`, { method: 'POST', token: admin });
  await fillCart(demo.accessToken, 'burger-lab');
  const waiting = (await api('/api/orders', { method: 'POST', token: demo.accessToken, body: { paymentMethod: 'wallet', area: 'Maadi', address: '14 Road 9, 3rd floor', notes: 'Extra pickles' } })).order;
  await api(`/api/orders/${waiting.id}/status`, { method: 'PATCH', token: staff, body: { status: 'accepted' } });
  // two more orders in other kitchens so the board and the "busy" status have something to show
  for (const c of customers.slice(0, 4)) {
    await fillCart(c.accessToken, 'nile-grill');
    await api('/api/orders', { method: 'POST', token: c.accessToken, body: { paymentMethod: 'wallet', area: c.area, address: 'Demo address' } });
  }
  log(`demo customer: order ${first.code} delivered, order ${waiting.code} in the kitchen; Nile Grill is busy`);

  // support: one resolved ticket with a refund, one open
  const t1 = await api('/api/support/tickets', { method: 'POST', token: demo.accessToken, body: { orderId: first.id, category: 'missing_item', subject: 'the lemon mint was missing', message: 'Everything arrived except the drink.' } });
  await api(`/api/support/tickets/${t1.id}/assign`, { method: 'POST', token: staff });
  await new Promise((resolve) => {
    const s = io(GW, { path: '/ws/support', auth: { token: staff }, transports: ['websocket'] });
    s.on('connect', () => s.emit('join_ticket', { ticketId: t1.id }, () => s.emit('send', { ticketId: t1.id, text: 'Sorry about that! Refunding the drink now.' }, () => { s.close(); resolve(); })));
    setTimeout(resolve, 8000);
  });
  await api(`/api/support/tickets/${t1.id}/refund`, { method: 'POST', token: staff, body: { amount: 25, reason: 'Missing lemon mint' } });
  await api(`/api/support/tickets/${t1.id}/resolve`, { method: 'POST', token: staff });
  await api('/api/support/tickets', { method: 'POST', token: customers[1].accessToken, body: { category: 'payment', subject: 'charged twice for one order', message: 'I see two transactions in my wallet history.' } });
  log('support tickets created (one refunded + resolved, one open)');

  await api('/api/notifications/announce', { method: 'POST', token: admin, body: { title: 'Welcome to Sufra 👋', body: 'Use YALLA20 for 20% off your next order.', link: '/offers' } });
  console.log('\n✅ Seed complete.\n   Admin     admin@sufra.app    / Admin@123\n   Staff     staff@sufra.app    / Staff@123   (kitchen + support)\n   Courier   courier@sufra.app  / Courier@123\n   Customer  customer@sufra.app / Customer@123\n');
  process.exit(0);
})().catch((e) => {
  console.error('\n❌ Seed failed:', e.message);
  process.exit(1);
});
