# Deployment guide

Target: **MongoDB Atlas** (free M0) for the databases, **Render** (free web services) for the gateway, auth and the 14 microservices, **Vercel** (free) for the Next.js frontend. Total cost: 0.

## 1. MongoDB Atlas
1. Create a free **M0** cluster on https://cloud.mongodb.com.
2. *Database Access*: add a user (username and password).
3. *Network Access*: **Allow access from anywhere (0.0.0.0/0)**, because Render's outgoing IPs are not fixed.
4. *Connect → Drivers*: copy the URI, for example `mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`.
   Do **not** add a database name: each service uses its own (`sufra_restaurants`, `sufra_orders`, …).

## 2. Push the code to GitHub
```bash
git init && git add . && git commit -m "Sufra"
git branch -M main
git remote add origin https://github.com/<you>/sufra.git
git push -u origin main
```
`.env` files are in `.gitignore`; never commit them.

## 3. Render: every backend service in one go
1. https://dashboard.render.com → **New → Blueprint** → choose the repository. Render reads `render.yaml` and proposes **16 web services** and the env group `sufra-shared`.
2. Fill in what it asks for:
   - `MONGODB_URI`: the Atlas URI from step 1.
   - `FRONTEND_URL` (payments service): `http://localhost:3000` for now; change it after step 4.
   - `JWT_SECRET`, `INTERNAL_API_KEY`, `WEBHOOK_SECRET` and `MOCKPAY_SECRET` are generated automatically and shared by all services.
3. Click **Apply**. Each service builds (`npm ci --include=dev && npm run build -w services/<name>`) and starts (`node services/<name>/dist/main.js`). Health check path: `/health`.
4. Service-to-service URLs (`ORDERS_SERVICE_URL`, …) are filled automatically from each service's `RENDER_EXTERNAL_URL`.
   **If a URL variable is empty** (Render sometimes cannot resolve it on the first sync): open the service → *Environment* and paste the other service's URL, for example `ORDERS_SERVICE_URL = https://sufra-orders.onrender.com`. The table at the end of this file lists which service needs which URL.
5. Open `https://<gateway>.onrender.com/api/status`: all 15 services should show `up: true`.
6. Seed the online database from your laptop:
   ```bash
   GATEWAY_URL=https://<gateway>.onrender.com npm run seed
   GATEWAY_URL=https://<gateway>.onrender.com npm run e2e     # optional, 59 checks
   ```
   Windows PowerShell: `$env:GATEWAY_URL="https://..."; npm run seed`

> If a name like `sufra-orders` is already taken on Render, Render adds a suffix. Always copy the real URL from the dashboard.

## 4. Vercel: the frontend
> Prefer Cloudflare? The frontend is also ready for Cloudflare Workers: follow [CLOUDFLARE.md](CLOUDFLARE.md) instead of this step.

1. https://vercel.com → **Add New → Project** → import the same repository.
2. **Root Directory: `frontend`** (Next.js is detected).
3. Environment variable: `NEXT_PUBLIC_GATEWAY_URL = https://<gateway>.onrender.com`.
4. Deploy **after seeding**: SSG and ISR pages fetch data at build time. If the backend was asleep, those pages show an empty state; redeploy, or wait for ISR to refresh them.
5. Copy the Vercel URL into the payments service's `FRONTEND_URL` on Render (MockPay sends the customer back there after paying).

WebSockets (`/ws/tracking`, `/ws/support`) and SSE work on Render's free plan through the gateway; nothing extra to configure.

## 5. Before the discussion (free services sleep)
Free Render services sleep after 15 minutes without traffic and need about a minute to wake up. Five minutes before the discussion:
```bash
GATEWAY_URL=https://<gateway>.onrender.com npm run warmup
GATEWAY_URL=https://<gateway>.onrender.com npm run demo:live   # couriers on the road for the live map
```
or open `https://<your-frontend>.vercel.app/system` and wait for 15/15 up.

## Which service needs which URL

| Service | Needs |
|---|---|
| api-gateway | all 15 `*_SERVICE_URL`: AUTH, RESTAURANTS, MENUS, CARTS, ORDERS, PAYMENTS, WALLET, DELIVERY, TRACKING, REVIEWS, RATINGS, SUPPORT, CHAT, NOTIFICATIONS, PROMOTIONS |
| carts-service | MENUS, RESTAURANTS, PROMOTIONS |
| orders-service | CARTS, RESTAURANTS, MENUS, PROMOTIONS, PAYMENTS, WALLET, DELIVERY, NOTIFICATIONS |
| payments-service | `GATEWAY_PUBLIC_URL`, `FRONTEND_URL` |
| wallet-service | PAYMENTS |
| delivery-service | ORDERS, TRACKING, NOTIFICATIONS |
| tracking-service | DELIVERY, ORDERS |
| reviews-service | ORDERS, RATINGS, NOTIFICATIONS |
| ratings-service | RESTAURANTS |
| support-service | ORDERS, CHAT, WALLET, NOTIFICATIONS |
| chat-service | SUPPORT |
| promotions-service | NOTIFICATIONS |
| auth, restaurants, menus, notifications | none |

Every service also uses `MONGODB_URI`, `JWT_SECRET`, `INTERNAL_API_KEY` and `DB_NAME` (+ `WEBHOOK_SECRET` for orders, payments and wallet, `MOCKPAY_SECRET` for payments). `PORT` is set by Render. Optional: `TRACKING_TICK_MS` (tracking speed), `LONG_POLL_TIMEOUT_MS` (orders), `RATE_LIMIT_PER_MINUTE` (gateway).

## Alternatives
- Any Docker host: `docker build --build-arg SERVICE=restaurants-service -t sufra-restaurants .` (root `Dockerfile`).
- Render's free tier gives 750 instance hours per month per workspace, and sleeping services use none, so 16 services are fine for a project and its discussion. Do not keep them all awake 24/7.
