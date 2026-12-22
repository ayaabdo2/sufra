# Member 7 — Notifications & Promotions

> CS425 Team Project — **Sufra** (سُفرة), a service-oriented food delivery platform for Cairo  
> **Student:** `<name>`  **ID:** `<student id>`  
> **Services:** `notifications-service`, `promotions-service`  **Real-time feature:** Server-Sent Events (SSE), personal notification stream

## 1. Overview of my microservices

### notifications-service  (port 4701, database `sufra_notifications`)

The inbox of every customer and a personal **SSE stream** behind the bell in the navigation bar. Every other service sends events here (order status, courier, refunds, replies, offers), and they appear on the screen immediately.

### promotions-service  (port 4702, database `sufra_promotions`)

Coupon codes and offers: percent, fixed or free delivery, minimum order, restaurant-only codes, total usage limits and **once per customer**. Carts and Orders ask it to price a code; new offers are announced to every customer over the notification stream.

Both services are independent NestJS applications with their **own MongoDB database**, their own `package.json`, build and deployment. The frontend reaches them only through the API Gateway.

## 2. Architecture diagram

![Architecture](diagrams/member-7.png)

```mermaid
flowchart LR
  classDef mine fill:#e5372a,stroke:#7a1610,color:#ffffff,font-weight:bold
  classDef mate fill:#e3f1e5,stroke:#2f6b3a,color:#14201a
  classDef ext fill:#e1edf8,stroke:#3b82c4,color:#14201a
  classDef shared fill:#ffffff,stroke:#5d6b62,color:#14201a
  FE[Next.js frontend<br/>Vercel]:::shared
  GW[API Gateway<br/>Render]:::shared
  AUTH[Auth Service]:::shared
  GW --> AUTH
  NOTIFICATIONS[notifications-service<br/>Member 7]:::mine
  PROMOTIONS[promotions-service<br/>Member 7]:::mine
  FE -->|HTTPS + SSE| GW
  GW -->|REST + SSE| NOTIFICATIONS
  GW --> PROMOTIONS
  NOTIFICATIONS --> NDB[(sufra_notifications)]
  PROMOTIONS --> PDB[(sufra_promotions)]
  PROMOTIONS -->|announce offers| NOTIFICATIONS
  CARTS[carts / orders<br/>Member 2]:::mate -->|validate, redeem| PROMOTIONS
  CARTS -->|order status| NOTIFICATIONS
  M3[payments / wallet<br/>Member 3]:::mate -->|payment events| NOTIFICATIONS
  M4[delivery<br/>Member 4]:::mate -->|courier updates| NOTIFICATIONS
  M5[reviews<br/>Member 5]:::mate -->|replies| NOTIFICATIONS
  M6[support<br/>Member 6]:::mate -->|ticket updates| NOTIFICATIONS
```

Red = my services, green = teammates' services I integrate with, white = shared components (frontend, gateway, auth). Every service owns its database.

## 3. API endpoints

Every response uses one envelope: `{ "success": true, "service": "<name>", "data": …, "meta": { "durationMs", "timestamp" } }`; errors: `{ "success": false, "error": { "statusCode", "message", "path" } }`. Public paths go through the gateway (`http://localhost:4000` locally). Interactive Swagger docs: `http://localhost:<port>/docs`.

### notifications-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/notifications/stream?token=<jwt>` | Personal SSE stream (token in the query: EventSource cannot send headers) | Customer JWT |
| GET | `/api/notifications/me` | Inbox + unread count (X-Unread-Count header) | Customer JWT |
| PATCH | `/api/notifications/<notifId>/read` | Mark one as read | Customer JWT |
| POST | `/api/notifications/read-all` | Mark all as read | Customer JWT |
| POST | `/api/notifications/internal` | Any service sends a notification | Internal key |
| POST | `/api/notifications/announce` | Announcement to everyone | Admin JWT |
| GET | `/api/notifications/stats` | Open streams | Public |

#### Request / response examples (captured from the running system)

**GET /api/notifications/stream** — Personal SSE stream (token in the query: EventSource cannot send headers)

```http
GET /api/notifications/stream?token=<jwt>
Accept: text/event-stream
```

```json
200 OK  (Content-Type: text/event-stream)


event: hello
id: 1
data: {"userName":"Demo Customer","unread":32}

… the stream stays open; a `ping` heartbeat every 15 s
```

**GET /api/notifications/me** — Inbox + unread count (X-Unread-Count header)

```http
GET /api/notifications/me
Authorization: Bearer <jwt>
```

```json
200  X-Unread-Count: 32
{
  "success": true,
  "service": "notifications-service",
  "data": {
    "unread": 32,
    "items": [
      {
        "id": "6b21c80ceef1990245ad01c9",
        "type": "support",
        "title": "SUP-3069 resolved",
        "body": "The tahini was missing",
        "link": "/support/tickets/6b21c80c7399674ecded0b60",
        "source": "support-service",
        "broadcast": false,
        "read": false,
        "createdAt": "2026-12-15T23:06:52.164Z"
      },
      {
        "id": "6b21c80ceef1990245ad01c7",
        "type": "support",
        "title": "Refund: EGP 15",
        "body": "Missing tahini — credited to your Sufra wallet.",
        "link": "/wallet",
        "source": "support-service",
        "broadcast": false,
        "read": false,
        "createdAt": "2026-12-15T23:06:52.150Z"
      },
      "… (30 more)"
    ]
  },
  "meta": {
    "durationMs": 20,
    "timestamp": "2026-12-15T23:06:54.712Z"
  }
}
```

**PATCH /api/notifications/<notifId>/read** — Mark one as read

```http
PATCH /api/notifications/6b21c7e7eef1990245ad01bd/read
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "notifications-service",
  "data": {
    "id": "6b21c7e7eef1990245ad01bd",
    "type": "promo",
    "title": "🎁 New offer: E2E flash offer",
    "body": "Use code E2E975667. 10% off for testers.",
    "link": "/offers/E2E975667",
    "source": "promotions-service",
    "broadcast": true,
    "read": true,
    "createdAt": "2026-12-15T23:06:15.698Z"
  },
  "meta": {
    "durationMs": 22,
    "timestamp": "2026-12-15T23:06:54.738Z"
  }
}
```

**POST /api/notifications/read-all** — Mark all as read

```http
POST /api/notifications/read-all
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "notifications-service",
  "data": {
    "updated": 31
  },
  "meta": {
    "durationMs": 58,
    "timestamp": "2026-12-15T23:06:54.799Z"
  }
}
```

**POST /api/notifications/internal** — Any service sends a notification

```http
POST /api/notifications/internal
x-internal-key: <INTERNAL_API_KEY>   (service-to-service, blocked at the gateway)

{
  "userId": "6b21c6f1dcb79a50e3776b74",
  "type": "delivery",
  "title": "Your order is on the way 🛵",
  "body": "Nour is 6 minutes away",
  "link": "/orders"
}
```

```json
201
{
  "success": true,
  "service": "notifications-service",
  "data": {
    "id": "6b21c80eeef1990245ad01d0",
    "type": "delivery",
    "title": "Your order is on the way 🛵",
    "body": "Nour is 6 minutes away",
    "link": "/orders",
    "source": "internal",
    "broadcast": false,
    "read": false,
    "createdAt": "2026-12-15T23:06:54.801Z"
  },
  "meta": {
    "durationMs": 2,
    "timestamp": "2026-12-15T23:06:54.803Z"
  }
}
```

**POST /api/notifications/announce** — Announcement to everyone

```http
POST /api/notifications/announce
Authorization: Bearer <jwt>

{
  "title": "Free delivery tonight",
  "body": "All orders above EGP 150 until midnight.",
  "link": "/offers"
}
```

```json
201
{
  "success": true,
  "service": "notifications-service",
  "data": {
    "id": "6b21c80eeef1990245ad01d2",
    "type": "system",
    "title": "Free delivery tonight",
    "body": "All orders above EGP 150 until midnight.",
    "link": "/offers",
    "source": "admin",
    "broadcast": true,
    "read": false,
    "createdAt": "2026-12-15T23:06:54.806Z"
  },
  "meta": {
    "durationMs": 3,
    "timestamp": "2026-12-15T23:06:54.808Z"
  }
}
```

**GET /api/notifications/stats** — Open streams

```http
GET /api/notifications/stats
```

```json
200
{
  "success": true,
  "service": "notifications-service",
  "data": {
    "connectedUsers": 0,
    "openStreams": 0
  },
  "meta": {
    "durationMs": 1,
    "timestamp": "2026-12-15T23:06:54.811Z"
  }
}
```

### promotions-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/promotions` | Live offers (ExpiryInterceptor adds isLive, endsIn) | Public |
| GET | `/api/promotions/codes` | Active codes (generateStaticParams) | Public |
| GET | `/api/promotions/yalla20` | One offer (CouponCodePipe) | Public |
| GET | `/api/promotions/admin/all` | All offers including paused | Admin JWT |
| POST | `/api/promotions` | Create an offer and announce it | Admin JWT |
| POST | `/api/promotions/<newCode>/flash` | Flash alert to every open stream | Admin JWT |
| POST | `/api/promotions/internal/validate` | Price a code for a cart (called by Carts and Orders) | Internal key |
| PATCH | `/api/promotions/<newCode>` | Pause or resume | Admin JWT |
| POST | `/api/promotions/internal/redeem` | Record a use (called by Orders) | Internal key |

#### Request / response examples (captured from the running system)

**GET /api/promotions** — Live offers (ExpiryInterceptor adds isLive, endsIn)

```http
GET /api/promotions
```

```json
200
{
  "success": true,
  "service": "promotions-service",
  "data": [
    {
      "id": "6b21c6f082b8d178065c6931",
      "code": "SWEET15",
      "title": "15% off desserts",
      "description": "15% off at Om Ali & Co, up to EGP 30.",
      "type": "percent",
      "value": 15,
      "minOrder": 60,
      "maxDiscount": 30,
      "restaurantSlug": "om-ali-co",
      "startsAt": "2026-12-14T23:02:08.611Z",
      "endsAt": "2026-12-20T23:02:08.611Z",
      "usageLimit": null,
      "usedCount": 0,
      "active": true,
      "emoji": "🍮",
      "color": "#9d174d",
      "…": "3 more fields"
    },
    {
      "id": "6b21c6f082b8d178065c692e",
      "code": "FREEDEL",
      "title": "Free delivery",
      "description": "No delivery fee on orders above EGP 80.",
      "type": "free_delivery",
      "value": 0,
      "minOrder": 80,
      "maxDiscount": null,
      "restaurantSlug": null,
      "startsAt": "2026-12-14T23:02:08.611Z",
      "endsAt": "2026-12-22T23:02:08.611Z",
      "usageLimit": null,
      "usedCount": 1,
      "active": true,
      "emoji": "🛵",
      "color": "#2f6b3a",
      "…": "3 more fields"
    },
  …
```

**GET /api/promotions/codes** — Active codes (generateStaticParams)

```http
GET /api/promotions/codes
```

```json
200
{
  "success": true,
  "service": "promotions-service",
  "data": [
    "YALLA20",
    "FREEDEL",
    "… (4 more)"
  ],
  "meta": {
    "durationMs": 1,
    "timestamp": "2026-12-15T23:06:54.821Z"
  }
}
```

**GET /api/promotions/yalla20** — One offer (CouponCodePipe)

```http
GET /api/promotions/yalla20
```

```json
200
{
  "success": true,
  "service": "promotions-service",
  "data": {
    "id": "6b21c6f082b8d178065c692d",
    "code": "YALLA20",
    "title": "20% off everything",
    "description": "20% off orders above EGP 100 at every restaurant, up to EGP 60.",
    "type": "percent",
    "value": 20,
    "minOrder": 100,
    "maxDiscount": 60,
    "restaurantSlug": null,
    "startsAt": "2026-12-14T23:02:08.611Z",
    "endsAt": "2026-12-29T23:02:08.611Z",
    "usageLimit": null,
    "usedCount": 0,
    "active": true,
    "emoji": "🔥",
    "color": "#e5372a",
    "…": "3 more fields"
  },
  "meta": {
    "durationMs": 3,
    "timestamp": "2026-12-15T23:06:54.827Z"
  }
}
```

**GET /api/promotions/admin/all** — All offers including paused

```http
GET /api/promotions/admin/all
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "promotions-service",
  "data": [
    {
      "id": "6b21c80282b8d178065c6958",
      "code": "TRY359",
      "title": "Docs demo 10%",
      "description": "10% off, used by the documentation run.",
      "type": "percent",
      "value": 10,
      "minOrder": 0,
      "maxDiscount": null,
      "restaurantSlug": null,
      "startsAt": "2026-12-15T23:06:42.189Z",
      "endsAt": "2026-12-22T23:06:42.189Z",
      "usageLimit": null,
      "usedCount": 1,
      "active": true,
      "emoji": "🎁",
      "color": "#e5372a",
      "…": "3 more fields"
    },
    {
      "id": "6b21c7e782b8d178065c6952",
      "code": "E2E975667",
      "title": "E2E flash offer",
      "description": "10% off for testers.",
      "type": "percent",
      "value": 10,
      "minOrder": 0,
      "maxDiscount": null,
      "restaurantSlug": null,
      "startsAt": "2026-12-15T23:06:15.672Z",
      "endsAt": "2026-12-22T23:06:15.672Z",
      "usageLimit": null,
      "usedCount": 0,
      "active": false,
      "emoji": "🎁",
      "color": "#e5372a",
      "…": "3 more fields"
    },
  …
```

**POST /api/promotions** — Create an offer and announce it

```http
POST /api/promotions
Authorization: Bearer <jwt>

{
  "code": "DOCS497",
  "title": "25% off tonight",
  "description": "On every order above EGP 120, max EGP 75 off.",
  "type": "percent",
  "value": 25,
  "minOrder": 120,
  "maxDiscount": 75,
  "emoji": "🌙",
  "color": "#7c3aed",
  "announce": false
}
```

```json
201
{
  "success": true,
  "service": "promotions-service",
  "data": {
    "id": "6b21c80e82b8d178065c6967",
    "code": "DOCS497",
    "title": "25% off tonight",
    "description": "On every order above EGP 120, max EGP 75 off.",
    "type": "percent",
    "value": 25,
    "minOrder": 120,
    "maxDiscount": 75,
    "restaurantSlug": null,
    "startsAt": "2026-12-15T23:06:54.836Z",
    "endsAt": "2026-12-22T23:06:54.836Z",
    "usageLimit": null,
    "usedCount": 0,
    "active": true,
    "emoji": "🌙",
    "color": "#7c3aed",
    "…": "3 more fields"
  },
  "meta": {
    "durationMs": 4,
    "timestamp": "2026-12-15T23:06:54.839Z"
  }
}
```

**POST /api/promotions/<newCode>/flash** — Flash alert to every open stream

```http
POST /api/promotions/DOCS497/flash
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "promotions-service",
  "data": {
    "sent": true,
    "code": "DOCS497"
  },
  "meta": {
    "durationMs": 3,
    "timestamp": "2026-12-15T23:06:54.844Z"
  }
}
```

**POST /api/promotions/internal/validate** — Price a code for a cart (called by Carts and Orders)

```http
POST /api/promotions/internal/validate
x-internal-key: <INTERNAL_API_KEY>   (service-to-service, blocked at the gateway)

{
  "code": "DOCS497",
  "userId": "6b21c6f1dcb79a50e3776b74",
  "subtotal": 180,
  "deliveryFee": 15,
  "restaurantSlug": "koshary-corner"
}
```

```json
200
{
  "success": true,
  "service": "promotions-service",
  "data": {
    "code": "DOCS497",
    "title": "25% off tonight",
    "type": "percent",
    "discount": 45
  },
  "meta": {
    "durationMs": 4,
    "timestamp": "2026-12-15T23:06:54.850Z"
  }
}
```

**PATCH /api/promotions/<newCode>** — Pause or resume

```http
PATCH /api/promotions/DOCS497
Authorization: Bearer <jwt>

{
  "active": false
}
```

```json
200
{
  "success": true,
  "service": "promotions-service",
  "data": {
    "id": "6b21c80e82b8d178065c6967",
    "code": "DOCS497",
    "title": "25% off tonight",
    "description": "On every order above EGP 120, max EGP 75 off.",
    "type": "percent",
    "value": 25,
    "minOrder": 120,
    "maxDiscount": 75,
    "restaurantSlug": null,
    "startsAt": "2026-12-15T23:06:54.836Z",
    "endsAt": "2026-12-22T23:06:54.836Z",
    "usageLimit": null,
    "usedCount": 0,
    "active": false,
    "emoji": "🌙",
    "color": "#7c3aed",
    "…": "3 more fields"
  },
  "meta": {
    "durationMs": 5,
    "timestamp": "2026-12-15T23:06:54.861Z"
  }
}
```

**POST /api/promotions/internal/redeem** — Record a use (called by Orders)

```http
POST /api/promotions/internal/redeem   (x-internal-key, called by Orders after checkout)

{ "code": "YALLA20", "userId": "6b21a6b5…", "orderId": "6b21a70d…", "discount": 27 }
```

```json
200 OK
{ "success": true, "data": { "redeemed": true, "usedCount": 4 } }

Same customer again -> 409 { "error": { "message": "You already used YALLA20" } } (unique index on redemptionKey "YALLA20:<userId>")
```

## 4. Database schemas

### Database `sufra_notifications` (notifications-service)

**Collection `notifications`**

| Field | Type / notes |
|---|---|
| `userId` | string or null (null = broadcast to everyone) |
| `type` | order | delivery | payment | review | support | promo | restaurant | system |
| `title / body / link` | string |
| `source` | service that sent it |
| `readBy` | string[] of user ids (works for broadcasts too) |
| `createdAt` | timestamp |

### Database `sufra_promotions` (promotions-service)

**Collection `promotions`**

| Field | Type / notes |
|---|---|
| `code` | string, unique, upper case |
| `title / description` | string |
| `type` | percent | fixed | free_delivery |
| `value` | number |
| `minOrder` | number |
| `maxDiscount` | number or null |
| `restaurantSlug` | string or null (null = every restaurant) |
| `startsAt / endsAt` | dates |
| `usageLimit / usedCount` | number or null / number |
| `active` | boolean |
| `emoji / color` | display |

**Collection `redemptions`**

| Field | Type / notes |
|---|---|
| `redemptionKey` | string, unique "CODE:userId" (once per customer, enforced by the database) |
| `code / userId / orderId` | links |
| `discount` | number |

## 5. Real-time feature

**Method:** Server-Sent Events (SSE), one private stream per logged-in user

**Why this method:** Notifications go from the server to one user and the browser never needs to answer, so a two-way socket is unnecessary. SSE reconnects by itself and travels through the gateway like any HTTP request. Member 1 also uses SSE, but for a public restaurant stream; this is a private, authenticated stream with an inbox behind it.

**Event flow:**

1. The bell opens new EventSource(GATEWAY + "/api/notifications/stream?token=<jwt>"); JwtAuthGuard accepts the token from the query.
2. The first frame is `hello` with the unread count; a `ping` comes every 15 s.
3. Another service calls POST /api/notifications/internal (for example Delivery: "Nour is on the way"). The notification is stored and pushed to that user's stream; broadcasts go to every stream.
4. The browser shows a toast, increases the badge, and /notifications (SSR) shows the stored inbox.
5. An admin creating an offer on /admin/promotions makes Promotions broadcast a `promo` notification to everyone at once.

**How to test it:**

- Log in as customer@sufra.app in one window.
- In another window, as admin@sufra.app, create an offer on /admin/promotions or press "Flash alert".
- The customer sees a toast and the bell count rises, without reloading.
- Terminal: `curl -N "http://localhost:4000/api/notifications/stream?token=<jwt>"`

## 6. Next.js pages and rendering methods

| Page | Method | Why |
|---|---|---|
| `/offers` | ISR (60 s) | Offer list refreshed in the background. |
| `/offers/[code]` | SSG + generateStaticParams | One static page per code built at build time; new codes are generated on first visit. |
| `/notifications` | SSR | Personal inbox rendered with the cookie on each request; live updates through the bell (SSE). |
| `/admin/promotions` | CSR | Admin tool. |

In the App Router: **SSG** = `export const dynamic = "force-static"` (+ `generateStaticParams` for dynamic routes), **ISR** = `export const revalidate = <seconds>`, **SSR** = `export const dynamic = "force-dynamic"`, **CSR** = a `"use client"` page that fetches in `useEffect`. Every page shows a small tag in the bottom-left corner with its rendering method and owner.

## 7. NestJS building blocks

### notifications-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/notifications/notifications.controller.ts` | REST + @Sse("stream") |
| Service | `src/notifications/notifications.service.ts, notification-stream.service.ts` | Inbox; per-user RxJS streams with a 15 s ping |
| Module | `src/notifications/notifications.module.ts` | Notification model |
| Pipes | `src/notifications/parse-type.pipe.ts` | ?type=order,delivery filter |
| Interceptor | `src/notifications/unread-header.interceptor.ts` | X-Unread-Count header |
| DTO | `src/notifications/notifications.dto.ts` | InternalNotificationDto, AnnouncementDto |
| Guard | `src/common/guards/jwt-auth.guard.ts` | Accepts Bearer header or ?token= (for EventSource) |

### promotions-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/promotions/promotions.controller.ts` | PromotionsController under /api/promotions |
| Service | `src/promotions/promotions.service.ts` | Validation rules, atomic redeem, broadcast |
| Module | `src/promotions/promotions.module.ts` | Promotion + Redemption models |
| Pipes | `src/promotions/coupon-code.pipe.ts` | CouponCodePipe |
| Interceptor | `src/promotions/expiry.interceptor.ts` | ExpiryInterceptor: isLive, endsIn, soldOut |
| DTO | `src/promotions/promotions.dto.ts` | CreatePromotionDto, ValidateDto, RedeemDto |
| Guard | `src/common/guards/*` | RolesGuard(admin), InternalKeyGuard |

Shared infrastructure copied into each service under `src/common/`: `bootstrap.ts` (global ValidationPipe, AllExceptionsFilter, LoggingInterceptor, ResponseEnvelopeInterceptor, Swagger), `guards/` (JwtAuthGuard, RolesGuard, InternalKeyGuard), `decorators/` (@Roles, @CurrentUser, @SkipEnvelope), `pipes/parse-object-id.pipe.ts`, `http/internal-http.ts` (service-to-service client), `health/health.controller.ts`.

## 8. Integration with teammates' services

- Receives notifications from **Orders (M2)**, **Payments and Wallet (M3)**, **Delivery (M4)**, **Reviews (M5)** and **Support (M6)** through `POST /api/notifications/internal`.
- Promotions is called by **Carts and Orders (M2)**: `internal/validate` to price a code and `internal/redeem` after an order is placed.
- Promotions calls **Notifications** (same owner) to announce new offers.

Service-to-service calls go **directly** between services (not through the gateway) with `callService()` in `src/common/http/internal-http.ts` and the shared `x-internal-key` header, checked by `InternalKeyGuard`. The gateway removes that header from public traffic, so internal endpoints cannot be called from a browser. Base URLs come from environment variables (section 9).

## 9. Deployment

| Component | Platform | Online URL |
|---|---|---|
| notifications-service | Render (free web service, Node 22) | `https://sufra-notifications.onrender.com` (replace with your real URL) |
| promotions-service | Render (free web service, Node 22) | `https://sufra-promotions.onrender.com` (replace with your real URL) |
| API Gateway | Render | `https://sufra-gateway.onrender.com` |
| Frontend | Vercel | `https://<your-project>.vercel.app` |
| Databases | MongoDB Atlas (M0 free cluster) | one database per service |

**Environment variable names** (no secrets):

- `notifications-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`
- `promotions-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`, `NOTIFICATIONS_SERVICE_URL`

Build command: `npm ci --include=dev && npm run build -w services/<service>`. Start command: `node services/<service>/dist/main.js`. Health check: `/health`. All of this is declared in `render.yaml` (Render Blueprint). Full steps: `docs/DEPLOYMENT.md`.

## 10. Run and test locally

```bash
cp .env.example .env            # set MONGODB_URI (local MongoDB or Atlas)
npm install
npm run dev                     # builds and starts the gateway, auth and all 14 services
npm run seed                    # demo data: restaurants, customers, orders, reviews, tickets
npm run e2e                     # 59 automated checks, including every real-time method
npm run demo:live               # puts couriers on the road for the live map
cd frontend && npm install && npm run dev   # http://localhost:3000
```

Demo accounts: `customer@sufra.app / Customer@123`, `staff@sufra.app / Staff@123`, `courier@sufra.app / Courier@123`, `admin@sufra.app / Admin@123`.

### Screenshots

![npm run dev](screenshots/00-terminal-dev.png)
*the gateway, auth and the 14 services starting, each with its own database*

![npm run e2e](screenshots/00-terminal-e2e.png)
*59 end-to-end checks passing*

![next build](screenshots/00-terminal-build.png)
*Next.js build output: ○ static, ● SSG, ƒ server-rendered (SSR), Revalidate column = ISR*

![30-offers-isr](screenshots/30-offers-isr.png)
*offers isr*

![31-offer-ssg](screenshots/31-offer-ssg.png)
*offer ssg*

![32-notifications-ssr](screenshots/32-notifications-ssr.png)
*notifications ssr*

![33-admin-promotions-csr](screenshots/33-admin-promotions-csr.png)
*admin promotions csr*
