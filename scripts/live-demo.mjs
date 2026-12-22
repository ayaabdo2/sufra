/**
 * Puts couriers on the road for a live demo: places fresh orders (the demo customer + a few seeded
 * customers), walks them through the kitchen and marks them ready, which dispatches the nearest courier.
 * Open /track/<id> (as customer@sufra.app) or /dispatch (as staff/admin/courier) to watch them move.
 *
 *   npm run demo:live            (needs the seed to have run once)
 */
import { api, fillCart, login } from './lib.mjs';

const RESTAURANTS = ['hawawshi-house', 'alex-fish-market', 'wok-street', 'feteer-w-helw'];
const AREAS = ['Maadi', 'Heliopolis', 'Mohandessin', 'New Cairo'];

const staff = (await login('staff@sufra.app', 'Staff@123')).accessToken;
const people = [await login('customer@sufra.app', 'Customer@123'), ...(await Promise.all([1, 2, 3].map((i) => login(`user${i}@sufra.app`, 'Customer@123'))))];

const placed = [];
for (const [i, p] of people.entries()) {
  await fillCart(p.accessToken, RESTAURANTS[i], i);
  const { order } = await api('/api/orders', { method: 'POST', token: p.accessToken, body: { paymentMethod: 'wallet', area: AREAS[i], address: `${20 + i} Demo Street` } });
  placed.push({ who: p.user.email, order });
}
// mark them ready one after another so the couriers leave a little apart
for (const { order } of placed) {
  for (const s of ['accepted', 'preparing', 'ready']) await api(`/api/orders/${order.id}/status`, { method: 'PATCH', token: staff, body: { status: s } });
}
for (const { who, order } of placed) console.log(`${order.code}  ${order.restaurantName.padEnd(18)} -> ${order.area.padEnd(12)} ${who}  /track/${order.id}`);
console.log(JSON.stringify({ demoOrderId: placed[0].order.id }));
