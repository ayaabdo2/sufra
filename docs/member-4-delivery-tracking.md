# Member 4 — Delivery & Tracking

> CS425 Team Project — **Sufra** (سُفرة), a service-oriented food delivery platform for Cairo  
> **Student:** `<name>`  **ID:** `<student id>`  
> **Services:** `delivery-service`, `tracking-service`  **Real-time feature:** WebSockets (socket.io), live courier map

## 1. Overview of my microservices

### delivery-service  (port 4401, database `sufra_delivery`)

Delivery zones and fees, the courier fleet and **dispatch**: when the kitchen marks an order ready, the nearest available courier (Manhattan distance on the city grid) gets the job and the Tracking Service starts the trip.

### tracking-service  (port 4402, database `sufra_tracking`)

Live trips. For each job it plans a street route (courier -> restaurant -> customer), moves the courier one step per tick (bikes 1 block, motorbikes and cars 2), waits a moment at the restaurant, and broadcasts every position over **WebSockets**.

Both services are independent NestJS applications with their **own MongoDB database**, their own `package.json`, build and deployment. The frontend reaches them only through the API Gateway.

## 2. Architecture diagram

![Architecture](diagrams/member-4.png)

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
  DELIVERY[delivery-service<br/>Member 4]:::mine
  TRACKING[tracking-service<br/>Member 4]:::mine
  FE -->|HTTPS + WebSocket| GW
  GW --> DELIVERY
  GW -->|REST + /ws/tracking| TRACKING
  DELIVERY --> DDB[(sufra_delivery)]
  TRACKING --> TDB[(sufra_tracking)]
  ORDERS[orders-service<br/>Member 2]:::mate -->|zone, dispatch on ready| DELIVERY
  DELIVERY -->|start trip| TRACKING
  TRACKING -->|arrived| DELIVERY
  DELIVERY -->|picked_up, delivered| ORDERS
  TRACKING -->|who may watch| ORDERS
  DELIVERY -->|courier on the way| NOTIF[notifications-service<br/>Member 7]:::mate
```

Red = my services, green = teammates' services I integrate with, white = shared components (frontend, gateway, auth). Every service owns its database.

## 3. API endpoints

Every response uses one envelope: `{ "success": true, "service": "<name>", "data": …, "meta": { "durationMs", "timestamp" } }`; errors: `{ "success": false, "error": { "statusCode", "message", "path" } }`. Public paths go through the gateway (`http://localhost:4000` locally). Interactive Swagger docs: `http://localhost:<port>/docs`.

### delivery-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/delivery/zones` | Nine Cairo zones with fees | Public |
| GET | `/api/delivery/zones/new%20cairo` | One zone (ZoneNamePipe: "new cairo" -> "New Cairo") | Public |
| GET | `/api/delivery/couriers` | The fleet with status and position | Public |
| GET | `/api/delivery/jobs/active` | Jobs on the road | Courier/Staff/Admin JWT |
| GET | `/api/delivery/jobs/order/<deliveredOrderId>` | The job of one order (JobAccessGuard) | Customer JWT |
| PATCH | `/api/delivery/couriers/<courierId>/status` | Courier goes online / offline | Courier/Admin JWT |
| POST | `/api/delivery/internal/jobs` | Dispatch the nearest courier (called by Orders) | Internal key |
| POST | `/api/delivery/internal/jobs/:id/arrived` | Tracking reports arrival at pickup / dropoff | Internal key |
| POST | `/api/delivery/jobs/order/<deliveredOrderId>/complete` | Mark delivered now (admin override) | Courier/Admin JWT |

#### Request / response examples (captured from the running system)

**GET /api/delivery/zones** — Nine Cairo zones with fees

```http
GET /api/delivery/zones
```

```json
200
{
  "success": true,
  "service": "delivery-service",
  "data": [
    {
      "name": "Zamalek",
      "center": {
        "x": 30,
        "y": 30
      },
      "fee": 15,
      "color": "#2f6b3a"
    },
    {
      "name": "Mohandessin",
      "center": {
        "x": 12,
        "y": 36
      },
      "fee": 15,
      "color": "#0d9488"
    },
    "… (7 more)"
  ],
  "meta": {
    "durationMs": 0,
    "timestamp": "2026-12-15T23:06:51.773Z"
  }
}
```

**GET /api/delivery/zones/new%20cairo** — One zone (ZoneNamePipe: "new cairo" -> "New Cairo")

```http
GET /api/delivery/zones/new%20cairo
```

```json
200
{
  "success": true,
  "service": "delivery-service",
  "data": {
    "name": "New Cairo",
    "center": {
      "x": 92,
      "y": 77
    },
    "fee": 25,
    "color": "#db2777"
  },
  "meta": {
    "durationMs": 1,
    "timestamp": "2026-12-15T23:06:51.776Z"
  }
}
```

**GET /api/delivery/couriers** — The fleet with status and position

```http
GET /api/delivery/couriers
```

```json
200
{
  "success": true,
  "service": "delivery-service",
  "data": [
    {
      "id": "6b21c6f0d0980887a06216cd",
      "name": "Hassan Mahmoud",
      "vehicle": "motorbike",
      "status": "available",
      "position": {
        "x": 92,
        "y": 74
      },
      "rating": 4.9,
      "deliveries": 6,
      "color": "#e5372a",
      "currentJob": null
    },
    {
      "id": "6b21c6f0d0980887a06216cf",
      "name": "Karim Fathy",
      "vehicle": "bike",
      "status": "available",
      "position": {
        "x": 63,
        "y": 83
      },
      "rating": 4.7,
      "deliveries": 5,
      "color": "#2f6b3a",
      "currentJob": null
    },
    "… (6 more)"
  ],
  "meta": {
    "durationMs": 9,
    "timestamp": "2026-12-15T23:06:51.787Z"
  }
}
```

**GET /api/delivery/jobs/active** — Jobs on the road

```http
GET /api/delivery/jobs/active
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "delivery-service",
  "data": [],
  "meta": {
    "durationMs": 8,
    "timestamp": "2026-12-15T23:06:51.801Z"
  }
}
```

**GET /api/delivery/jobs/order/<deliveredOrderId>** — The job of one order (JobAccessGuard)

```http
GET /api/delivery/jobs/order/6b21c78d293a8dfa84add722
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "delivery-service",
  "data": {
    "id": "6b21c795d0980887a06217e2",
    "orderId": "6b21c78d293a8dfa84add722",
    "orderCode": "KVNV",
    "customerName": "Demo Customer",
    "restaurantSlug": "hawawshi-house",
    "restaurantName": "Hawawshi House",
    "pickup": {
      "x": 22,
      "y": 52
    },
    "dropoff": {
      "x": 92,
      "y": 74
    },
    "area": "New Cairo",
    "status": "delivered",
    "distanceUnits": 130,
    "pickedUpAt": "2026-12-15T23:05:07.080Z",
    "deliveredAt": "2026-12-15T23:05:34.644Z",
    "courier": {
      "id": "6b21c6f0d0980887a06216cd",
      "name": "Hassan Mahmoud",
      "vehicle": "motorbike"
    },
    "distanceKm": 23.4
  },
  "meta": {
    "durationMs": 0,
    "timestamp": "2026-12-15T23:06:51.810Z"
  }
}
```

**PATCH /api/delivery/couriers/<courierId>/status** — Courier goes online / offline

```http
PATCH /api/delivery/couriers/6b21c6f0d0980887a06216cd/status
Authorization: Bearer <jwt>

{
  "status": "available"
}
```

```json
200
{
  "success": true,
  "service": "delivery-service",
  "data": {
    "id": "6b21c6f0d0980887a06216cd",
    "name": "Hassan Mahmoud",
    "vehicle": "motorbike",
    "status": "available",
    "position": {
      "x": 92,
      "y": 74
    },
    "rating": 4.9,
    "deliveries": 6,
    "color": "#e5372a"
  },
  "meta": {
    "durationMs": 4,
    "timestamp": "2026-12-15T23:06:51.819Z"
  }
}
```

**POST /api/delivery/internal/jobs** — Dispatch the nearest courier (called by Orders)

```http
POST /api/delivery/internal/jobs   (x-internal-key, called by Orders when the kitchen marks "ready")

{
  "orderId": "6b21a70d…", "orderCode": "ZQTQ", "userId": "6b21a6b5…", "customerName": "Demo Customer",
  "restaurantSlug": "hawawshi-house", "restaurantName": "Hawawshi House",
  "pickup": { "x": 22, "y": 52 }, "dropoff": { "x": 63, "y": 85 }, "area": "Maadi"
}
```

```json
201 Created
{ "success": true, "data": {
  "id": "6b21a7e2…", "orderId": "6b21a70d…", "orderCode": "ZQTQ", "status": "assigned",
  "courier": { "id": "6b21a6b5…", "name": "Salma Ashraf", "vehicle": "motorbike" },
  "distanceUnits": 89, "distanceKm": 8.9, …
} }
```

**POST /api/delivery/internal/jobs/:id/arrived** — Tracking reports arrival at pickup / dropoff

```http
POST /api/delivery/internal/jobs/6b21a7e2…/arrived   (x-internal-key, called by Tracking)

{ "stop": "pickup", "position": { "x": 22, "y": 52 } }
```

```json
200 OK
{ "success": true, "data": { "id": "6b21a7e2…", "status": "picked_up", "pickedUpAt": "2026-12-16T00:47:12.004Z", … } }
```

**POST /api/delivery/jobs/order/<deliveredOrderId>/complete** — Mark delivered now (admin override)

```http
POST /api/delivery/jobs/order/6b21c78d293a8dfa84add722/complete
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "delivery-service",
  "data": {
    "id": "6b21c795d0980887a06217e2",
    "orderId": "6b21c78d293a8dfa84add722",
    "orderCode": "KVNV",
    "customerName": "Demo Customer",
    "restaurantSlug": "hawawshi-house",
    "restaurantName": "Hawawshi House",
    "pickup": {
      "x": 22,
      "y": 52
    },
    "dropoff": {
      "x": 92,
      "y": 74
    },
    "area": "New Cairo",
    "status": "delivered",
    "distanceUnits": 130,
    "pickedUpAt": "2026-12-15T23:05:07.080Z",
    "deliveredAt": "2026-12-15T23:05:34.644Z",
    "courier": {
      "id": "6b21c6f0d0980887a06216cd",
      "name": "Hassan Mahmoud",
      "vehicle": "motorbike"
    },
    "distanceKm": 23.4
  },
  "meta": {
    "durationMs": 43,
    "timestamp": "2026-12-15T23:06:51.865Z"
  }
}
```

### tracking-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/tracking/order/<deliveredOrderId>` | Trip of one order with its full route | Customer JWT |
| GET | `/api/tracking/fleet` | All active trips | Courier/Staff/Admin JWT |
| POST | `/api/tracking/internal/start` | Start a trip (called by Delivery, ClampPointsPipe) | Internal key |
| POST | `/api/tracking/internal/stop/:orderId` | Stop a trip (admin override) | Internal key |
| WS | `/ws/tracking` | socket.io: track_order, watch_fleet -> location | JWT in the handshake |

#### Request / response examples (captured from the running system)

**GET /api/tracking/order/<deliveredOrderId>** — Trip of one order with its full route

```http
GET /api/tracking/order/6b21c78d293a8dfa84add722
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "tracking-service",
  "data": {
    "orderId": "6b21c78d293a8dfa84add722",
    "userId": "6b21c6f1dcb79a50e3776b74",
    "courierId": "6b21c6f0d0980887a06216cd",
    "courierName": "Hassan Mahmoud",
    "vehicle": "motorbike",
    "color": "#e5372a",
    "position": {
      "x": 92,
      "y": 74
    },
    "pickup": {
      "x": 22,
      "y": 52
    },
    "dropoff": {
      "x": 92,
      "y": 74
    },
    "phase": "arrived",
    "active": false,
    "progress": 100,
    "etaSeconds": 0,
    "route": [
      {
        "x": 51,
        "y": 61
      },
      {
        "x": 50,
        "y": 61
      },
      "… (129 more)"
    ],
    "trail": [
      {
        "x": 51,
        "y": 61
      },
  …
```

**GET /api/tracking/fleet** — All active trips

```http
GET /api/tracking/fleet
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "tracking-service",
  "data": [],
  "meta": {
    "durationMs": 31,
    "timestamp": "2026-12-15T23:06:51.928Z"
  }
}
```

**POST /api/tracking/internal/start** — Start a trip (called by Delivery, ClampPointsPipe)

```http
POST /api/tracking/internal/start   (x-internal-key, called by Delivery)

{
  "orderId": "6b21a70d…", "jobId": "6b21a7e2…", "userId": "6b21a6b5…", "courierId": "6b21a6b5…",
  "courierName": "Salma Ashraf", "vehicle": "motorbike", "color": "#ea580c",
  "from": { "x": 41.3, "y": 39 }, "pickup": { "x": 22, "y": 52 }, "dropoff": { "x": 63, "y": 85 }
}
```

```json
201 Created
{ "success": true, "data": { "orderId": "6b21a70d…", "courierName": "Salma Ashraf", "phase": "to_restaurant", "position": { "x": 41, "y": 39 }, "progress": 0, "etaSeconds": 41, "active": true } }
```

**POST /api/tracking/internal/stop/:orderId** — Stop a trip (admin override)

```http
POST /api/tracking/internal/stop/6b21a70d…   (x-internal-key)
```

```json
200 OK
{ "success": true, "data": { "stopped": true } }
```

**WS /ws/tracking** — socket.io: track_order, watch_fleet -> location

```http
io(GATEWAY, { path: "/ws/tracking", auth: { token: "<jwt>" } })

socket.emit("track_order", { orderId }, ack)   // ack: { ok, orderStatus, trip: { route, position, phase, etaSeconds, … }, serverTime }
socket.emit("watch_fleet", {}, ack)            // couriers, staff, admins only (WsFleetGuard): { ok, trips: [ … ] }
```

```
socket.on("location", { orderId, courierName: "Salma Ashraf", vehicle: "motorbike", position: { x: 31, y: 52 },
                      phase: "to_restaurant" | "at_restaurant" | "to_customer" | "arrived", progress: 37, etaSeconds: 23 })   // every tick
socket.on("exception", { status: "error", message: "Not your order" })
```

## 4. Database schemas

### Database `sufra_delivery` (delivery-service)

**Collection `couriers`**

| Field | Type / notes |
|---|---|
| `name` | string |
| `vehicle` | bike | motorbike | car |
| `status` | available | busy | offline |
| `position` | { x, y } |
| `rating / deliveries` | number |
| `color` | map colour |
| `accountEmail` | login of the courier, or null |

**Collection `jobs`**

| Field | Type / notes |
|---|---|
| `orderId / orderCode` | link to Orders |
| `userId / customerName` | customer |
| `restaurantSlug / restaurantName` | restaurant |
| `pickup / dropoff` | { x, y } |
| `area` | zone |
| `courierId / courierName / vehicle` | assigned courier |
| `status` | assigned | picked_up | delivered |
| `distanceUnits` | grid distance (DistanceInterceptor adds km) |
| `pickedUpAt / deliveredAt` | dates |

### Database `sufra_tracking` (tracking-service)

**Collection `trips`**

| Field | Type / notes |
|---|---|
| `orderId / jobId / userId` | links |
| `courierId / courierName / vehicle / color` | courier |
| `pickup / dropoff` | { x, y } |
| `route` | array of { x, y }, one grid step each |
| `pickupIndex` | index of the restaurant in the route |
| `index` | current position in the route |
| `phase` | to_restaurant | at_restaurant | to_customer | arrived |
| `waitTicks` | ticks spent at the restaurant |
| `active` | boolean |
| `finishedAt` | date or null |

## 5. Real-time feature

**Method:** WebSockets (socket.io) through the gateway at path /ws/tracking

**Why this method:** A courier position changes every second for every trip. WebSockets keep one open connection per viewer and push tiny `location` messages with no request overhead, and rooms let the server send each customer only their own courier while dispatchers see everyone. Member 6 also uses WebSockets, but for two-way chat; here the stream is server-to-client positions with role-based rooms.

**Event flow:**

1. The kitchen marks an order ready; Orders calls Delivery, which picks the nearest courier and calls POST /api/tracking/internal/start.
2. The browser on /track/<orderId> connects with io(GATEWAY, { path: "/ws/tracking", auth: { token } }) and emits `track_order`; the server checks with Orders that the order is the caller's and joins room order:<id>.
3. Every tick the service moves each courier and emits `location` { position, phase, progress, etaSeconds } to the order room and to the fleet room.
4. At the restaurant and at the door it calls Delivery (`arrived`), which tells Orders "picked_up" / "delivered" and Notifications sends the customer a message.
5. The /dispatch page joins the `fleet` room (WsFleetGuard) and sees every courier move.

**How to test it:**

- Run `npm run demo:live` (or mark an order ready on /kitchen).
- Open /track/<orderId> as customer@sufra.app: the scooter moves, the trail turns red, the countdown drops.
- Open /dispatch as courier@sufra.app: every courier on one map.
- DevTools > Network > WS shows `location` frames.

## 6. Next.js pages and rendering methods

| Page | Method | Why |
|---|---|---|
| `/track/[orderId]` | SSR + WebSockets | The first paint already has the route and position (cookie read on the server); then the socket moves it. |
| `/couriers` | ISR (30 s) | Roster changes slowly. |
| `/delivery-zones` | SSG | Fixed zones and fees. |
| `/dispatch` | CSR + WebSockets | Operations screen for couriers and staff. |

In the App Router: **SSG** = `export const dynamic = "force-static"` (+ `generateStaticParams` for dynamic routes), **ISR** = `export const revalidate = <seconds>`, **SSR** = `export const dynamic = "force-dynamic"`, **CSR** = a `"use client"` page that fetches in `useEffect`. Every page shows a small tag in the bottom-left corner with its rendering method and owner.

## 7. NestJS building blocks

### delivery-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/delivery/delivery.controller.ts` | DeliveryController under /api/delivery |
| Service | `src/delivery/delivery.service.ts, zones.ts` | Nearest-courier dispatch, arrivals, zones |
| Module | `src/delivery/delivery.module.ts` | Courier + Job models |
| Pipes | `src/delivery/zone-name.pipe.ts` | ZoneNamePipe |
| Interceptor | `src/delivery/distance.interceptor.ts` | DistanceInterceptor adds distanceKm |
| DTO | `src/delivery/delivery.dto.ts` | CreateJobDto, ArrivedDto, CourierStatusDto |
| Guard | `src/delivery/job-access.guard.ts` | JobAccessGuard: customer of the order, couriers, staff, admins |

### tracking-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/tracking/tracking.controller.ts` | REST under /api/tracking |
| Service | `src/tracking/tracking.service.ts` | Route planning and ONE tick loop for all trips (TRACKING_TICK_MS) |
| Module | `src/tracking/tracking.module.ts` | Trip model + TrackingGateway |
| Pipes | `src/tracking/clamp-points.pipe.ts` | ClampPointsPipe snaps points onto the grid |
| Interceptor | `src/tracking/ws-ack-time.interceptor.ts` | WsAckTimeInterceptor logs latency and stamps serverTime |
| DTO | `src/tracking/tracking.dto.ts` | StartTripDto, TrackOrderDto |
| Guard | `src/tracking/ws-roles.guard.ts` | WsFleetGuard: only couriers, staff, admins can watch the fleet |
| WebSocket gateway | `src/tracking/tracking.gateway.ts` | @WebSocketGateway({ path: "/ws/tracking" }) with rooms order:<id> and fleet |

Shared infrastructure copied into each service under `src/common/`: `bootstrap.ts` (global ValidationPipe, AllExceptionsFilter, LoggingInterceptor, ResponseEnvelopeInterceptor, Swagger), `guards/` (JwtAuthGuard, RolesGuard, InternalKeyGuard), `decorators/` (@Roles, @CurrentUser, @SkipEnvelope), `pipes/parse-object-id.pipe.ts`, `http/internal-http.ts` (service-to-service client), `health/health.controller.ts`.

## 8. Integration with teammates' services

- Called by **Orders (Member 2)**: `GET /api/delivery/zones/:name` at checkout and `POST /api/delivery/internal/jobs` when an order is ready.
- Delivery calls **Orders** `POST /api/orders/internal/:id/delivery-status` (picked_up, delivered) and **Notifications (M7)** to tell the customer who is coming.
- Tracking calls **Orders** `GET /api/orders/internal/:id` to check who may watch an order.
- Restaurant locations come from **Restaurants (M1)** on the same grid.

Service-to-service calls go **directly** between services (not through the gateway) with `callService()` in `src/common/http/internal-http.ts` and the shared `x-internal-key` header, checked by `InternalKeyGuard`. The gateway removes that header from public traffic, so internal endpoints cannot be called from a browser. Base URLs come from environment variables (section 9).

## 9. Deployment

| Component | Platform | Online URL |
|---|---|---|
| delivery-service | Render (free web service, Node 22) | `https://sufra-delivery.onrender.com` (replace with your real URL) |
| tracking-service | Render (free web service, Node 22) | `https://sufra-tracking.onrender.com` (replace with your real URL) |
| API Gateway | Render | `https://sufra-gateway.onrender.com` |
| Frontend | Vercel | `https://<your-project>.vercel.app` |
| Databases | MongoDB Atlas (M0 free cluster) | one database per service |

**Environment variable names** (no secrets):

- `delivery-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`, `ORDERS_SERVICE_URL`, `TRACKING_SERVICE_URL`, `NOTIFICATIONS_SERVICE_URL`
- `tracking-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`, `DELIVERY_SERVICE_URL`, `ORDERS_SERVICE_URL`, `TRACKING_TICK_MS` (optional, default 1000)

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

![17-live-tracking-websockets](screenshots/17-live-tracking-websockets.png)
*live tracking websockets*

![18-dispatch-websockets](screenshots/18-dispatch-websockets.png)
*dispatch websockets*

![19-couriers-isr](screenshots/19-couriers-isr.png)
*couriers isr*

![20-delivery-zones-ssg](screenshots/20-delivery-zones-ssg.png)
*delivery zones ssg*
