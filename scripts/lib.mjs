// Small helpers shared by seed.mjs and e2e.mjs
export const GW = (process.env.GATEWAY_URL ?? 'http://localhost:4000').replace(/\/$/, '');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function call(path, { method = 'GET', body, token, headers = {} } = {}) {
  const res = await fetch(`${GW}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(90_000),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* html or empty */ }
  return { status: res.status, headers: res.headers, json, data: json?.data, text, error: json?.error?.message };
}

export async function api(path, opts) {
  const r = await call(path, opts);
  if (r.status >= 400) throw Object.assign(new Error(`${opts?.method ?? 'GET'} ${path} -> ${r.status}: ${JSON.stringify(r.error)}`), { status: r.status });
  return r.data;
}

export async function account(name, email, password, area) {
  const reg = await call('/api/auth/register', { method: 'POST', body: { name, email, password, area } });
  if (reg.status === 201) return reg.data;
  return api('/api/auth/login', { method: 'POST', body: { email, password } });
}

export const login = (email, password) => api('/api/auth/login', { method: 'POST', body: { email, password } });

/** Minimal Server-Sent Events reader on top of fetch (Node has no EventSource). */
export function sse(path, onEvent) {
  const ctrl = new AbortController();
  (async () => {
    const res = await fetch(`${GW}${path}`, { headers: { accept: 'text/event-stream' }, signal: ctrl.signal });
    const dec = new TextDecoder();
    let buf = '';
    for await (const chunk of res.body) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const frame = buf.slice(0, i);
        buf = buf.slice(i + 2);
        const ev = /event: (.*)/.exec(frame)?.[1] ?? 'message';
        const data = frame.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
        try { onEvent(ev, JSON.parse(data)); } catch { onEvent(ev, data); }
      }
    }
  })().catch(() => undefined);
  return () => ctrl.abort();
}

export async function waitFor(fn, ms = 15000) {
  const t = Date.now();
  while (Date.now() - t < ms) {
    if (await fn()) return true;
    await sleep(150);
  }
  return false;
}

/** Fill a customer's cart from one restaurant until the minimum order is reached. */
export async function fillCart(token, slug, extra = 0) {
  await call('/api/carts/me', { method: 'DELETE', token });
  const r = await api(`/api/restaurants/${slug}`);
  const menu = (await api(`/api/menus/restaurant/${slug}`)).flatMap((s) => s.items).filter((i) => i.available);
  let cart;
  let i = 0;
  do {
    const item = menu[(i + extra) % menu.length];
    cart = await api('/api/carts/me/items', { method: 'POST', token, body: { menuItemId: item.id, qty: 1, replace: true } });
    i++;
  } while (cart.subtotal < r.minOrder && i < 10);
  return cart;
}

export async function topUp(token, amount = 1500) {
  const t = await api('/api/wallets/topup', { method: 'POST', token, body: { amount } });
  await api(`/api/payments/mockpay/${t.paymentId}/pay`, { method: 'POST', body: { cardNumber: '4242 4242 4242 4242', outcome: 'success' } });
  return t;
}
