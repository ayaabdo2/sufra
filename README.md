# Sufra (سُفرة) — food delivery for Cairo, built from microservices

CS425 Service-Oriented Computing, team project. A customer browses restaurants whose status changes live, fills a cart, pays from a wallet or by card, follows the order through the kitchen, watches the courier cross the Nile on a live map, reviews the meal, and chats with support if something is missing.

![Architecture](docs/diagrams/system.png)

- **Frontend:** Next.js 15 (App Router), every page tagged with its rendering method (CSR, SSR, SSG, ISR).
- **API Gateway:** one public entry point; proxies REST, SSE and WebSocket upgrades, adds request ids and rate limiting, hides internal endpoints.
- **Auth Service:** JWT login and roles: customer, staff, courier, admin.
- **14 NestJS microservices**, two per member, **each with its own MongoDB database**.

| Member | Services | Real-time feature | Method |
|---|---|---|---|
| 1 | restaurants, menus | Restaurant status and ETA change live on every open page | Server-Sent Events |
| 2 | carts, orders | Order tracker and kitchen board update the moment the status changes | Long polling |
| 3 | payments, wallet | Card payments confirmed by the provider, forwarded to orders and wallet | Webhooks (HMAC-signed) |
| 4 | delivery, tracking | Courier moving on the city map | WebSockets (positions) |
| 5 | reviews, ratings | New reviews and stars appear within 5 s | Short polling with ETag / 304 |
| 6 | support, chat | Live chat between customer and agent: typing, seen, presence | WebSockets (two-way chat) |
| 7 | notifications, promotions | Personal notification bell, offers announced to everyone | Server-Sent Events (personal stream) |

SSE and WebSockets each appear twice, for different features: SSE for a public restaurant stream (M1) and a private, authenticated inbox stream (M7); WebSockets for one-way position streaming with role-based rooms (M4) and two-way chat with presence (M6).

## Run it locally

Requirements: Node.js 22 and a MongoDB (local, Docker `docker run -p 27017:27017 mongo:7`, or a free Atlas cluster).

```bash
cp .env.example .env                 # set MONGODB_URI
npm install
npm run dev                          # builds and starts gateway (4000), auth and all 14 services
npm run seed                         # restaurants, customers, orders, reviews, tickets, offers
npm run e2e                          # 59 automated checks across all services and real-time methods

cd frontend
cp .env.example .env.local           # NEXT_PUBLIC_GATEWAY_URL=http://localhost:4000
npm install && npm run dev           # http://localhost:3000
```

Demo accounts:

| Role | Email | Password |
|---|---|---|
| Customer | customer@sufra.app | Customer@123 |
| Restaurant staff and support agent | staff@sufra.app | Staff@123 |
| Courier | courier@sufra.app | Courier@123 |
| Admin | admin@sufra.app | Admin@123 |

Useful scripts:

- `npm run demo:live` puts four couriers on the road (open `/track/<id>` or `/dispatch`).
- `npm run warmup` wakes sleeping free instances before a demo.
- `npm run reset -- --yes` drops every `sufra_*` database (then restart and seed).

Swagger for each service: `http://localhost:<port>/docs`. System status and the page-to-rendering map: `http://localhost:3000/system`.

## Repository layout

```
services/
  api-gateway/            shared   :4000
  auth-service/           shared   :4001
  restaurants-service/    M1 :4101    menus-service/          M1 :4102
  carts-service/          M2 :4201    orders-service/         M2 :4202
  payments-service/       M3 :4301    wallet-service/         M3 :4302
  delivery-service/       M4 :4401    tracking-service/       M4 :4402
  reviews-service/        M5 :4501    ratings-service/        M5 :4502
  support-service/        M6 :4601    chat-service/           M6 :4602
  notifications-service/  M7 :4701    promotions-service/     M7 :4702
frontend/                 Next.js app
scripts/                  dev, seed, e2e, live demo, warmup, reset
docs/                     one document per member + deployment + Arabic guide + screenshots + video
render.yaml               Render Blueprint (deploys all 16 backend services)
Dockerfile                optional, one image per service
```

Every service has the full set of NestJS building blocks: controller, service, module, custom pipe, custom interceptor, DTOs with class-validator, and a guard. Shared infrastructure lives in each service's `src/common/` (global validation, error filter, response envelope, logging, JWT / roles / internal-key guards, service-to-service HTTP client, health check).

## Documentation

| File | Content |
|---|---|
| `docs/member-1-restaurants-menus.md` … `docs/member-7-notifications-promotions.md` | The 10 required sections per member, with request/response examples captured from the running system |
| `docs/DEPLOYMENT.md` | MongoDB Atlas + Render + Vercel, step by step |
| `docs/CLOUDFLARE.md` | The frontend on Cloudflare Workers instead of Vercel (free plan) |
| `docs/GUIDE-AR.md` | Arabic walkthrough: how everything works, demo script, expected questions |
| `docs/pdf/` | The same documents as PDF |
| `docs/screenshots/`, `docs/video/` | Every page, and a recording of an order from kitchen to door |

## Deployment

Databases on MongoDB Atlas (M0, one database per service), backend on Render (`render.yaml` Blueprint: 16 free web services), frontend on Vercel or on Cloudflare Workers (root directory `frontend`; see [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md)). Full guide: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Environment variable names are in `.env.example`; never commit real values.
