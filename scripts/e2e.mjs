#!/usr/bin/env node
/**
 * End-to-end test of Sufra through the API gateway (run after `npm run seed`):
 *   npm run e2e                                         (local)
 *   GATEWAY_URL=https://<gateway>.onrender.com npm run e2e   (online)
 * Covers all 7 real-time features, the security rules and the cross-service integrations.
 */
import { io } from 'socket.io-client';
import { account, api, call, fillCart, GW, login, sleep, sse, topUp, waitFor } from './lib.mjs';

let passed = 0;
let failed = 0;
const ok = (cond, label, extra = '') => {
  cond ? passed++ : failed++;
  console.log(`${cond ? '  ✅' : '  ❌'} ${label}${extra ? `  — ${extra}` : ''}`);
};
const section = (t) => console.log(`\n▶ ${t}`);
const emit = (socket, ev, data) => new Promise((r) => socket.emit(ev, data, r));

(async () => {
  console.log(`Sufra E2E against ${GW}`);
  const admin = (await login('admin@sufra.app', 'Admin@123')).accessToken;
  const staff = (await login('staff@sufra.app', 'Staff@123')).accessToken;
  const me = await account('E2E Tester', `e2e${Date.now()}@sufra.app`, 'Test@1234', 'Zamalek');
  const T = me.accessToken;
  const other = (await login('user1@sufra.app', 'Customer@123')).accessToken;

  section('Gateway & shared components');
  const status = await api('/api/status');
  ok(status.up === status.total, `all services healthy (${status.up}/${status.total})`);
  ok(!!(await call('/api/restaurants')).headers.get('x-request-id'), 'gateway adds X-Request-Id');
  const internal = await call(`/api/orders/internal/000000000000000000000000`, { headers: { 'x-internal-key': 'change-me-internal-key' } });
  ok(internal.status === 401, 'internal endpoints unreachable through the gateway (x-internal-key stripped)', `HTTP ${internal.status}`);
  ok((await call('/api/restaurants/koshary-corner/status', { method: 'PATCH', token: T, body: { status: 'closed' } })).status === 403, 'RolesGuard: a customer cannot change a restaurant status (403)');
  ok((await call('/api/carts/me')).status === 401, 'JwtAuthGuard: no token -> 401');
  const bad = await call('/api/auth/register', { method: 'POST', body: { name: 'x', email: 'nope', password: '1' } });
  ok(bad.status === 400 && Array.isArray(bad.error), 'ValidationPipe + DTO reject bad input with field errors');

  section('Member 1 — SSE: live restaurant status');
  const statusEvents = [];
  const stopStatus = sse('/api/restaurants/live/stream', (ev, d) => statusEvents.push({ ev, d }));
  ok(await waitFor(() => statusEvents.some((e) => e.ev === 'snapshot' && Array.isArray(e.d))), 'stream opens with a snapshot of every restaurant');
  ok((await call('/api/restaurants?cuisine=SUSHI')).status === 400, 'ParseCuisinePipe rejects an unknown cuisine');
  ok((await api('/api/restaurants/green-bowl')).etaLabel?.includes('min'), 'EtaLabelInterceptor adds "25–35 min" style labels');
  await api('/api/restaurants/green-bowl/status', { method: 'PATCH', token: staff, body: { status: 'busy' } });
  ok(await waitFor(() => statusEvents.some((e) => e.ev === 'status' && e.d.slug === 'green-bowl' && e.d.status === 'busy'), 5000), 'staff sets Green Bowl to busy -> pushed to every client instantly');
  await api('/api/restaurants/green-bowl/status', { method: 'PATCH', token: staff, body: { status: 'auto' } });

  section('Member 2 — Cart + checkout saga');
  await topUp(T, 1000);
  await waitFor(async () => (await api('/api/wallets/me', { token: T })).balance >= 1300, 8000);
  let cart = await fillCart(T, 'green-bowl');
  ok(cart.items.length > 0 && cart.subtotal >= 80, `cart filled from Menus (EGP ${cart.subtotal}), delivery fee from Restaurants (EGP ${cart.deliveryFee})`);
  const menuOther = (await api('/api/menus/restaurant/koshary-corner'))[0].items[0];
  const conflict = await call('/api/carts/me/items', { method: 'POST', token: T, body: { menuItemId: menuOther.id, qty: 1 } });
  ok(conflict.status === 409, 'one restaurant per cart (409 without replace=true)');
  const wrong = await call('/api/carts/me/coupon', { method: 'PUT', token: T, body: { code: 'koshary 10' } });
  ok(wrong.status === 409 && /only works at/i.test(wrong.error), 'Promotions rejects KOSHARY10 at another restaurant', wrong.error);
  cart = await api('/api/carts/me/coupon', { method: 'PUT', token: T, body: { code: 'free del' } });
  ok(cart.couponCode === 'FREEDEL' && cart.discount === cart.deliveryFee, 'CouponCodePipe normalised "free del" -> FREEDEL, discount = delivery fee');
  const loadBefore = statusEvents.filter((e) => e.d?.slug === 'green-bowl' && /new order/.test(e.d.reason)).length;
  const { order } = await api('/api/orders', { method: 'POST', token: T, body: { paymentMethod: 'wallet', area: 'zamalek', address: '5 Brazil St.' } });
  ok(order.status === 'placed' && order.discount > 0, `order ${order.code} placed and paid from the wallet (EGP ${order.total})`);
  ok((await api('/api/carts/me', { token: T })).items.length === 0, 'cart emptied after checkout');
  ok(await waitFor(() => statusEvents.filter((e) => e.d?.slug === 'green-bowl' && /new order/.test(e.d.reason)).length > loadBefore, 5000), 'kitchen load +1 reported to Restaurants -> ETA pushed over SSE');
  ok((await call('/api/carts/me/coupon', { method: 'PUT', token: T, body: { code: 'FREEDEL' } })).status === 400, 'a code cannot be applied to an empty cart');
  await waitFor(async () => (await api('/api/promotions/FREEDEL')).usedCount > 0, 3000);
  await fillCart(T, 'green-bowl');
  const again = await call('/api/carts/me/coupon', { method: 'PUT', token: T, body: { code: 'FREEDEL' } });
  ok(again.status === 409 && /already used/i.test(again.error), 'a coupon can be used once per customer (unique redemption)', again.error);
  await call('/api/carts/me', { method: 'DELETE', token: T });

  section('Member 2 — Long polling (order tracker + kitchen)');
  const t0 = Date.now();
  const waiting = call(`/api/orders/${order.id}/wait?version=${order.version}`, { token: T });
  await sleep(1500);
  await api(`/api/orders/${order.id}/status`, { method: 'PATCH', token: staff, body: { status: 'accepted' } });
  const woke = await waiting;
  ok(woke.data.changed && woke.data.order.status === 'accepted', `held request answered when the kitchen acted (${Date.now() - t0} ms, X-Long-Poll-Held-Ms=${woke.headers.get('x-long-poll-held-ms')})`);
  ok((await call(`/api/orders/${order.id}/status`, { method: 'PATCH', token: staff, body: { status: 'ready' } })).status === 409, 'kitchen state machine blocks accepted -> ready (409)');
  ok((await call(`/api/orders/${order.id}`, { token: other })).status === 403, 'OrderAccessGuard: another customer cannot read this order');
  const board = await api('/api/orders/kitchen/queue', { token: staff });
  const kWait = call(`/api/orders/kitchen/wait?since=${board.boardVersion}`, { token: staff });
  await sleep(400);
  await api(`/api/orders/${order.id}/status`, { method: 'PATCH', token: staff, body: { status: 'preparing' } });
  ok((await kWait).data.changed, 'kitchen board long-poll wakes on any order change');

  section('Member 3 — Webhooks (card payment)');
  await fillCart(T, 'om-ali-co');
  const card = await api('/api/orders', { method: 'POST', token: T, body: { paymentMethod: 'card', area: 'Zamalek', address: '5 Brazil St.' } });
  ok(card.order.status === 'awaiting_payment' && card.checkoutUrl.includes('/mockpay/checkout/'), 'card order waits for payment, MockPay checkout URL returned');
  ok((await call(new URL(card.checkoutUrl).pathname)).text.includes('MockPay'), 'hosted MockPay page served');
  ok((await call(`/api/payments/mockpay/${card.order.paymentId}/pay`, { method: 'POST', body: { cardNumber: '4242 4242 4242 4241', outcome: 'success' } })).status === 400, 'LuhnCardPipe rejects an invalid card');
  await api(`/api/payments/mockpay/${card.order.paymentId}/pay`, { method: 'POST', body: { cardNumber: '4242 4242 4242 4242', outcome: 'success' } });
  ok(await waitFor(async () => (await api(`/api/orders/${card.order.id}`, { token: T })).status === 'placed', 8000), 'signed webhook confirmed the order (provider -> Payments -> Orders)');
  const pay = await api(`/api/payments/${card.order.paymentId}`, { token: T });
  ok(pay.webhooks.some((w) => w.direction === 'incoming' && w.success) && pay.webhooks.some((w) => w.direction === 'outgoing' && w.responseStatus === 200), 'webhook log shows both deliveries with 200');
  ok((await call('/api/payments/webhooks/mockpay', { method: 'POST', body: { id: 'x', type: 'charge.succeeded', data: {} }, headers: { 'x-mockpay-signature': 't=1,v1=bad' } })).status === 401, 'forged webhook rejected (401)');
  await api(`/api/payments/${card.order.paymentId}/redeliver`, { method: 'POST', token: admin });
  await sleep(800);
  ok((await api(`/api/orders/${card.order.id}`, { token: T })).history.filter((h) => h.status === 'placed').length === 1, 'redelivered webhook is idempotent on the receiver');
  await api(`/api/orders/${card.order.id}/cancel`, { method: 'POST', token: T });

  section('Member 4 — WebSockets: live courier tracking');
  const sock = io(GW, { path: '/ws/tracking', auth: { token: T }, transports: ['websocket'] });
  const positions = [];
  sock.on('location', (p) => positions.push(p));
  const joined = await emit(sock, 'track_order', { orderId: order.id });
  ok(joined.ok && joined.serverTime, 'customer joined the room of their order (WsAckTimeInterceptor stamped serverTime)');
  const spy = io(GW, { path: '/ws/tracking', auth: { token: other }, transports: ['websocket'] });
  const spyErr = [];
  spy.on('exception', (e) => spyErr.push(e));
  spy.emit('track_order', { orderId: order.id });
  spy.emit('watch_fleet', {});
  ok(await waitFor(() => spyErr.some((e) => /not your order/i.test(e.message)) && spyErr.some((e) => /fleet view/i.test(e.message)), 5000), 'another customer cannot track this order or watch the fleet (WsFleetGuard)');
  spy.close();
  const ready = await api(`/api/orders/${order.id}/status`, { method: 'PATCH', token: staff, body: { status: 'ready' } });
  ok(!!ready.courier?.name, `"ready" dispatched the nearest courier: ${ready.courier?.name} (${ready.courier?.vehicle})`);
  ok(await waitFor(() => positions.length >= 3, 8000), `live positions streaming (${positions.length} so far)`);
  const p1 = positions[0]?.position;
  ok(await waitFor(() => positions.some((p) => p.phase === 'to_customer'), 90000), 'courier reached the restaurant -> order picked up');
  ok((await api(`/api/orders/${order.id}`, { token: T })).status === 'picked_up', 'Tracking -> Delivery -> Orders: status picked_up');
  ok(await waitFor(() => positions.some((p) => p.phase === 'arrived'), 120000), `courier arrived (${positions.length} position updates, started at ${p1?.x},${p1?.y})`);
  ok(await waitFor(async () => (await api(`/api/orders/${order.id}`, { token: T })).status === 'delivered', 8000), 'order delivered');
  sock.close();

  section('Member 5 — Short polling: reviews feed (ETag / 304)');
  const r1 = await call('/api/reviews/restaurant/green-bowl');
  const etag = r1.headers.get('etag');
  ok(r1.status === 200 && !!etag, `feed returned with ETag ${etag}`);
  ok((await call('/api/reviews/restaurant/green-bowl', { headers: { 'if-none-match': etag } })).status === 304, 'unchanged feed -> 304 Not Modified');
  ok((await call('/api/reviews', { method: 'POST', token: T, body: { orderId: card.order.id, stars: 5, food: 5, delivery: 5 } })).status === 403, 'ReviewEligibilityGuard: only delivered orders can be reviewed');
  const before = await api('/api/ratings/restaurant/green-bowl');
  const rev = await api('/api/reviews', { method: 'POST', token: T, body: { orderId: order.id, stars: 4, food: 5, delivery: 4, comment: 'Fresh   and tasty, the  packaging was trash though', tags: ['hot & fresh', 'hot & fresh'] } });
  ok(rev.review.comment === 'Fresh and tasty, the packaging was t***h though' && rev.review.tags.length === 1, 'CleanCommentPipe tidied and masked the comment');
  ok(rev.rating.count === before.count + 1, `Ratings updated: ${rev.rating.average}★ from ${rev.rating.count} reviews`);
  ok((await call('/api/reviews', { method: 'POST', token: T, body: { orderId: order.id, stars: 1, food: 1, delivery: 1 } })).status === 409, 'one review per order (unique)');
  const r2 = await call('/api/reviews/restaurant/green-bowl', { headers: { 'if-none-match': etag } });
  ok(r2.status === 200 && r2.headers.get('etag') !== etag, `new review -> next poll returns 200 with ETag ${r2.headers.get('etag')}`);
  ok(await waitFor(() => statusEvents.some((e) => e.d?.slug === 'green-bowl' && e.d.reason === 'new rating'), 5000), 'new average pushed to Restaurants (Member 1) and out over SSE');

  section('Member 6 — WebSockets: support chat');
  const ticket = await api('/api/support/tickets', { method: 'POST', token: T, body: { orderId: order.id, category: 'missing_item', subject: '  the   hummus was missing', message: 'No hummus in the bag.' } });
  ok(ticket.subject === 'The hummus was missing' && ticket.priority === 'high' && ticket.slaMinutesLeft !== undefined, 'TidyTicketPipe + priority rules (missing item = high) + SlaInterceptor');
  const cust = io(GW, { path: '/ws/support', auth: { token: T }, transports: ['websocket'] });
  const agent = io(GW, { path: '/ws/support', auth: { token: staff }, transports: ['websocket'] });
  const custMsgs = [];
  const agentMsgs = [];
  cust.on('message', (m) => custMsgs.push(m));
  agent.on('message', (m) => agentMsgs.push(m));
  const cj = await emit(cust, 'join_ticket', { ticketId: ticket.id });
  ok(cj.ok && cj.history.some((m) => m.senderRole === 'bot'), 'customer joined; the bot answered instantly');
  ok((await emit(agent, 'join_ticket', { ticketId: ticket.id })).role === 'agent', 'agent joined the same room');
  const intruder = io(GW, { path: '/ws/support', auth: { token: other }, transports: ['websocket'] });
  const intrErr = [];
  intruder.on('exception', (e) => intrErr.push(e));
  intruder.emit('join_ticket', { ticketId: ticket.id });
  ok(await waitFor(() => intrErr.some((e) => /not your ticket/i.test(e.message)), 5000), 'another customer cannot join the ticket');
  intruder.close();
  await emit(agent, 'send', { ticketId: ticket.id, text: 'Hi! <b>Sorry</b> about that.' });
  ok(await waitFor(() => custMsgs.some((m) => m.senderRole === 'agent' && m.text === 'Hi! Sorry about that.'), 5000), 'agent message delivered live, SanitizeMessagePipe stripped the HTML');
  ok(await waitFor(async () => !!(await api(`/api/support/tickets/${ticket.id}`, { token: T })).firstResponseAt, 5000), 'first agent reply recorded for the SLA');
  const w0 = (await api('/api/wallets/me', { token: T })).balance;
  await api(`/api/support/tickets/${ticket.id}/refund`, { method: 'POST', token: staff, body: { amount: 35, reason: 'Missing hummus' } });
  ok((await api('/api/wallets/me', { token: T })).balance === w0 + 35, 'refund credited to the wallet (Member 3)');
  ok(await waitFor(() => custMsgs.some((m) => m.senderRole === 'system' && /refunded EGP 35/.test(m.text)), 5000), 'refund announced in the chat');
  cust.close();
  agent.close();

  section('Member 7 — SSE notifications + promotions');
  const notes = [];
  const stopNotes = sse(`/api/notifications/stream?token=${T}`, (ev, d) => notes.push({ ev, d }));
  ok(await waitFor(() => notes.some((n) => n.ev === 'hello')), 'personal notification stream opened');
  const code = `E2E${Date.now().toString().slice(-6)}`;
  await api('/api/promotions', { method: 'POST', token: admin, body: { code, title: 'E2E flash offer', description: '10% off for testers.', type: 'percent', value: 10 } });
  ok(await waitFor(() => notes.some((n) => n.ev === 'notification' && n.d.type === 'promo' && n.d.body.includes(code)), 5000), 'new offer broadcast to every open stream');
  const live = await api(`/api/promotions/${code.toLowerCase()}`);
  ok(live.isLive && live.endsIn, `ExpiryInterceptor: offer live, ends in ${live.endsIn}`);
  const mine = await api('/api/notifications/me', { token: T });
  ok(mine.items.some((n) => n.type === 'delivery') && mine.items.some((n) => n.type === 'support'), 'inbox has delivery and support notifications from other services');
  // clean up: pause the test offer so it disappears from /offers and from the SSG code list
  await api(`/api/promotions/${code}`, { method: 'PATCH', token: admin, body: { active: false } });
  const codes = await api('/api/promotions/codes');
  const all = await api('/api/promotions/admin/all', { token: admin });
  ok(!codes.includes(code) && all.some((p) => p.code === code && !p.active), 'paused offer leaves the public list but stays in the admin list');
  stopNotes();
  stopStatus();

  console.log(`\n${failed ? '❌' : '✅'} ${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error('E2E crashed:', e);
  process.exit(1);
});
