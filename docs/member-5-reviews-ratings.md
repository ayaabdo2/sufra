# Member 5 — Reviews & Ratings

> CS425 Team Project — **Sufra** (سُفرة), a service-oriented food delivery platform for Cairo  
> **Student:** `<name>`  **ID:** `<student id>`  
> **Services:** `reviews-service`, `ratings-service`  **Real-time feature:** HTTP short polling with ETag / 304

## 1. Overview of my microservices

### reviews-service  (port 4501, database `sufra_reviews`)

Verified reviews: only a customer whose order was **delivered** can review it, once. Stars for overall, food and delivery, tags, a comment, "helpful" votes and a public reply from the restaurant. Restaurant pages poll the feed every 5 seconds, cheaply, thanks to ETags.

### ratings-service  (port 4502, database `sufra_ratings`)

Rating aggregates per restaurant: running totals, averages for food and delivery, the 1-5 star distribution and a **Bayesian** top list (a 5.0 from two reviews does not beat a 4.6 from fifty). Pushes the new average to the Restaurants Service.

Both services are independent NestJS applications with their **own MongoDB database**, their own `package.json`, build and deployment. The frontend reaches them only through the API Gateway.

## 2. Architecture diagram

![Architecture](diagrams/member-5.png)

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
  REVIEWS[reviews-service<br/>Member 5]:::mine
  RATINGS[ratings-service<br/>Member 5]:::mine
  FE -->|HTTPS + short polling| GW
  GW -->|REST + ETag| REVIEWS
  GW -->|REST + ETag| RATINGS
  REVIEWS --> RVDB[(sufra_reviews)]
  RATINGS --> RTDB[(sufra_ratings)]
  REVIEWS -->|verified buyer| ORDERS[orders-service<br/>Member 2]:::mate
  REVIEWS -->|add rating| RATINGS
  RATINGS -->|new average| REST[restaurants-service<br/>Member 1]:::mate
  REVIEWS -->|reply notification| NOTIF[notifications-service<br/>Member 7]:::mate
```

Red = my services, green = teammates' services I integrate with, white = shared components (frontend, gateway, auth). Every service owns its database.

## 3. API endpoints

Every response uses one envelope: `{ "success": true, "service": "<name>", "data": …, "meta": { "durationMs", "timestamp" } }`; errors: `{ "success": false, "error": { "statusCode", "message", "path" } }`. Public paths go through the gateway (`http://localhost:4000` locally). Interactive Swagger docs: `http://localhost:<port>/docs`.

### reviews-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/reviews/guidelines` | Rules and tags (SSG page) | Public |
| GET | `/api/reviews/restaurant/koshary-corner` | Review feed (sends an ETag) | Public |
| GET | `/api/reviews/restaurant/koshary-corner` | Same request with If-None-Match: nothing new -> 304 | Public |
| POST | `/api/reviews` | Write a review (ReviewEligibilityGuard + CleanCommentPipe) | Customer JWT |
| GET | `/api/reviews/me` | My reviews | Customer JWT |
| POST | `/api/reviews/<newReviewId>/helpful` | Toggle "helpful" (not on your own review) | Another user JWT |
| POST | `/api/reviews/<newReviewId>/reply` | Public reply from the restaurant | Staff/Admin JWT |
| PATCH | `/api/reviews/<newReviewId>/hide` | Hide a review that breaks the rules | Admin JWT |

#### Request / response examples (captured from the running system)

**GET /api/reviews/guidelines** — Rules and tags (SSG page)

```http
GET /api/reviews/guidelines
```

```json
200
{
  "success": true,
  "service": "reviews-service",
  "data": {
    "rules": [
      {
        "title": "Only real orders",
        "text": "You can review an order after it has been delivered to you — one review per o…"
      },
      {
        "title": "Rate three things",
        "text": "Overall stars, the food and the delivery, so restaurants and couriers both ge…"
      },
      "… (3 more)"
    ],
    "tags": [
      "hot & fresh",
      "generous portion",
      "… (6 more)"
    ]
  },
  "meta": {
    "durationMs": 0,
    "timestamp": "2026-12-15T23:06:51.932Z"
  }
}
```

**GET /api/reviews/restaurant/koshary-corner** — Review feed (sends an ETag)

```http
GET /api/reviews/restaurant/koshary-corner
```

```json
200  ETag: "v3"
{
  "success": true,
  "service": "reviews-service",
  "data": {
    "restaurantSlug": "koshary-corner",
    "version": 3,
    "reviews": [
      {
        "id": "6b21c70eafc909c5795596d2",
        "orderId": "6b21c70e293a8dfa84add63e",
        "orderCode": "4PEH",
        "restaurantSlug": "koshary-corner",
        "restaurantName": "Koshary Corner",
        "userName": "Salma Ashraf",
        "stars": 5,
        "food": 4,
        "delivery": 5,
        "comment": "The courier was super polite and fast.",
        "tags": [
          "fast delivery"
        ],
        "helpfulCount": 0,
        "helpfulByMe": false,
        "reply": {
          "text": "Thank you! Extra crispy onions next time 😉",
          "by": "Restaurant & Support Staff",
          "at": "2026-12-15T23:02:41.317Z"
        },
        "hidden": false,
        "createdAt": "2026-12-15T23:02:38.979Z"
      },
      {
        "id": "6b21c70cafc909c5795596b4",
        "orderId": "6b21c70c293a8dfa84add5a8",
        "orderCode": "MZN2",
        "restaurantSlug": "koshary-corner",
        "restaurantName": "Koshary Corner",
        "userName": "Mariam Samir",
        "stars": 5,
        "food": 5,
        "delivery": 5,
        "comment": "Ordering again tomorrow!",
  …
```

**GET /api/reviews/restaurant/koshary-corner** — Same request with If-None-Match: nothing new -> 304

```http
GET /api/reviews/restaurant/koshary-corner
If-None-Match: "v3"
```

```json
304 Not Modified  ETag: "v3"
(empty body: nothing new since version "v3"; the poll cost almost nothing)
```

**POST /api/reviews** — Write a review (ReviewEligibilityGuard + CleanCommentPipe)

```http
POST /api/reviews
Authorization: Bearer <jwt>

{
  "orderId": "6b21c78d293a8dfa84add722",
  "stars": 5,
  "food": 5,
  "delivery": 4,
  "comment": "Hot,   generous and   the crispy onions were perfect.",
  "tags": [
    "hot & fresh",
    "generous portion",
    "hot & fresh"
  ]
}
```

```json
201
{
  "success": true,
  "service": "reviews-service",
  "data": {
    "review": {
      "id": "6b21c80bafc909c579559706",
      "orderId": "6b21c78d293a8dfa84add722",
      "orderCode": "KVNV",
      "restaurantSlug": "hawawshi-house",
      "restaurantName": "Hawawshi House",
      "userName": "Demo Customer",
      "stars": 5,
      "food": 5,
      "delivery": 4,
      "comment": "Hot, generous and the crispy onions were perfect.",
      "tags": [
        "hot & fresh",
        "generous portion"
      ],
      "helpfulCount": 0,
      "helpfulByMe": false,
      "reply": null,
      "hidden": false,
      "createdAt": "2026-12-15T23:06:51.972Z"
    },
    "rating": {
      "restaurantSlug": "hawawshi-house",
      "restaurantName": "Hawawshi House",
      "count": 3,
      "average": 4,
      "food": 4.3,
      "delivery": 3.7,
      "distribution": {
        "3": 1,
        "4": 1,
        "5": 1
      },
      "version": 3
    }
  },
  "meta": {
    "durationMs": 13,
  …
```

**GET /api/reviews/me** — My reviews

```http
GET /api/reviews/me
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "reviews-service",
  "data": [
    {
      "id": "6b21c80bafc909c579559706",
      "orderId": "6b21c78d293a8dfa84add722",
      "orderCode": "KVNV",
      "restaurantSlug": "hawawshi-house",
      "restaurantName": "Hawawshi House",
      "userName": "Demo Customer",
      "stars": 5,
      "food": 5,
      "delivery": 4,
      "comment": "Hot, generous and the crispy onions were perfect.",
      "tags": [
        "hot & fresh",
        "generous portion"
      ],
      "helpfulCount": 0,
      "helpfulByMe": false,
      "reply": null,
      "hidden": false,
      "createdAt": "2026-12-15T23:06:51.972Z"
    }
  ],
  "meta": {
    "durationMs": 11,
    "timestamp": "2026-12-15T23:06:51.999Z"
  }
}
```

**POST /api/reviews/<newReviewId>/helpful** — Toggle "helpful" (not on your own review)

```http
POST /api/reviews/6b21c80bafc909c579559706/helpful
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "reviews-service",
  "data": {
    "id": "6b21c80bafc909c579559706",
    "orderId": "6b21c78d293a8dfa84add722",
    "orderCode": "KVNV",
    "restaurantSlug": "hawawshi-house",
    "restaurantName": "Hawawshi House",
    "userName": "Demo Customer",
    "stars": 5,
    "food": 5,
    "delivery": 4,
    "comment": "Hot, generous and the crispy onions were perfect.",
    "tags": [
      "hot & fresh",
      "generous portion"
    ],
    "helpfulCount": 1,
    "helpfulByMe": true,
    "reply": null,
    "hidden": false,
    "createdAt": "2026-12-15T23:06:51.972Z"
  },
  "meta": {
    "durationMs": 14,
    "timestamp": "2026-12-15T23:06:52.016Z"
  }
}
```

**POST /api/reviews/<newReviewId>/reply** — Public reply from the restaurant

```http
POST /api/reviews/6b21c80bafc909c579559706/reply
Authorization: Bearer <jwt>

{
  "text": "Thank you! See you again soon."
}
```

```json
201
{
  "success": true,
  "service": "reviews-service",
  "data": {
    "id": "6b21c80bafc909c579559706",
    "orderId": "6b21c78d293a8dfa84add722",
    "orderCode": "KVNV",
    "restaurantSlug": "hawawshi-house",
    "restaurantName": "Hawawshi House",
    "userName": "Demo Customer",
    "stars": 5,
    "food": 5,
    "delivery": 4,
    "comment": "Hot, generous and the crispy onions were perfect.",
    "tags": [
      "hot & fresh",
      "generous portion"
    ],
    "helpfulCount": 1,
    "helpfulByMe": false,
    "reply": {
      "text": "Thank you! See you again soon.",
      "by": "Restaurant & Support Staff",
      "at": "2026-12-15T23:06:52.026Z"
    },
    "hidden": false,
    "createdAt": "2026-12-15T23:06:51.972Z"
  },
  "meta": {
    "durationMs": 13,
    "timestamp": "2026-12-15T23:06:52.033Z"
  }
}
```

**PATCH /api/reviews/<newReviewId>/hide** — Hide a review that breaks the rules

```http
PATCH /api/reviews/6b21c80bafc909c579559706/hide
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "reviews-service",
  "data": {
    "id": "6b21c80bafc909c579559706",
    "orderId": "6b21c78d293a8dfa84add722",
    "orderCode": "KVNV",
    "restaurantSlug": "hawawshi-house",
    "restaurantName": "Hawawshi House",
    "userName": "Demo Customer",
    "stars": 5,
    "food": 5,
    "delivery": 4,
    "comment": "Hot, generous and the crispy onions were perfect.",
    "tags": [
      "hot & fresh",
      "generous portion"
    ],
    "helpfulCount": 1,
    "helpfulByMe": false,
    "reply": {
      "text": "Thank you! See you again soon.",
      "by": "Restaurant & Support Staff",
      "at": "2026-12-15T23:06:52.026Z"
    },
    "hidden": true,
    "createdAt": "2026-12-15T23:06:51.972Z"
  },
  "meta": {
    "durationMs": 12,
    "timestamp": "2026-12-15T23:06:52.054Z"
  }
}
```

### ratings-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/ratings/restaurant/koshary-corner` | Summary + distribution (ETag) | Public |
| GET | `/api/ratings/top?limit=3` | Bayesian ranking (ParseLimitPipe) | Public |
| POST | `/api/ratings/internal/add` | Add one review to the totals (called by Reviews) | Internal key |

#### Request / response examples (captured from the running system)

**GET /api/ratings/restaurant/koshary-corner** — Summary + distribution (ETag)

```http
GET /api/ratings/restaurant/koshary-corner
```

```json
200  ETag: "v2"
{
  "success": true,
  "service": "ratings-service",
  "data": {
    "restaurantSlug": "koshary-corner",
    "restaurantName": "Koshary Corner",
    "count": 2,
    "average": 5,
    "food": 4.5,
    "delivery": 5,
    "distribution": {
      "5": 2
    },
    "version": 2
  },
  "meta": {
    "durationMs": 2,
    "timestamp": "2026-12-15T23:06:52.058Z"
  }
}
```

**GET /api/ratings/top** — Bayesian ranking (ParseLimitPipe)

```http
GET /api/ratings/top?limit=3
```

```json
200
{
  "success": true,
  "service": "ratings-service",
  "data": [
    {
      "restaurantSlug": "green-bowl",
      "restaurantName": "Green Bowl",
      "count": 4,
      "average": 4.8,
      "food": 4.8,
      "delivery": 4.5,
      "distribution": {
        "4": 1,
        "5": 3
      },
      "version": 4,
      "score": 4.3
    },
    {
      "restaurantSlug": "burger-lab",
      "restaurantName": "Burger Lab",
      "count": 3,
      "average": 4.7,
      "food": 4.7,
      "delivery": 4.7,
      "distribution": {
        "4": 1,
        "5": 2
      },
      "version": 3,
      "score": 4.3
    },
    "… (1 more)"
  ],
  "meta": {
    "durationMs": 2,
    "timestamp": "2026-12-15T23:06:52.063Z"
  }
}
```

**POST /api/ratings/internal/add** — Add one review to the totals (called by Reviews)

```http
POST /api/ratings/internal/add   (x-internal-key, called by Reviews)

{ "restaurantSlug": "koshary-corner", "restaurantName": "Koshary Corner", "stars": 5, "food": 5, "delivery": 4 }
```

```json
200 OK
{ "success": true, "data": { "restaurantSlug": "koshary-corner", "count": 3, "average": 5, "food": 4.7, "delivery": 4.7, "distribution": { "5": 3 }, "version": 3 } }

…then Ratings calls POST /api/restaurants/internal/rating (Member 1).
```

## 4. Database schemas

### Database `sufra_reviews` (reviews-service)

**Collection `reviews`**

| Field | Type / notes |
|---|---|
| `orderId` | string, unique (one review per order) |
| `orderCode` | string |
| `restaurantSlug / restaurantName` | restaurant |
| `userId / userName` | author |
| `stars / food / delivery` | integer 1-5 |
| `comment` | string (cleaned) |
| `tags` | string[] from a fixed list |
| `helpful` | string[] of user ids |
| `hidden` | boolean |
| `reply` | { text, by, at } or null |
| `createdAt` | timestamp |

**Collection `feed_versions`**

| Field | Type / notes |
|---|---|
| `restaurantSlug` | string, unique |
| `version` | number, +1 on every change: this is the ETag |

### Database `sufra_ratings` (ratings-service)

**Collection `rating_aggregates`**

| Field | Type / notes |
|---|---|
| `restaurantSlug` | string, unique |
| `restaurantName` | string |
| `count` | number |
| `sumStars / sumFood / sumDelivery` | running totals (averages = sum / count) |
| `distribution` | { "1": n, … "5": n } updated with $inc |
| `version` | number, the ETag of the summary |

## 5. Real-time feature

**Method:** HTTP short polling with ETag / 304 Not Modified

**Why this method:** New reviews arrive a few times an hour; a few seconds of delay is fine, and every visitor sees the same public feed. Short polling is the simplest method and is cacheable; with ETags, a poll that finds nothing new costs an empty 304, so polling every 5 seconds is cheap.

**Event flow:**

1. The SSR page renders the feed and remembers its version.
2. Every 5 s the browser sends GET /api/reviews/restaurant/<slug> and GET /api/ratings/restaurant/<slug> with `If-None-Match: "v<version>"`.
3. If nothing changed, ReviewsService answers early and ETagInterceptor returns 304 with no body.
4. When a customer posts a review, the version goes up, Ratings updates the totals and pushes the average to Restaurants (M1); the next poll gets 200 with the new feed, which flashes in the page.

**How to test it:**

- Open /restaurants/koshary-corner/reviews; the counter under the summary shows checks and "304 Not Modified" answers.
- In another window, as customer@sufra.app, review a delivered order on /my-reviews.
- Within 5 s the new review appears and the stars update. DevTools > Network shows 304s between changes.

## 6. Next.js pages and rendering methods

| Page | Method | Why |
|---|---|---|
| `/restaurants/[slug]/reviews` | SSR + short polling | Fresh reviews on first paint (SEO), then polling with ETags. |
| `/top-rated` | ISR (60 s) | A ranking can be a minute old. |
| `/reviews/guidelines` | SSG | Fixed rules. |
| `/my-reviews` | CSR | Private, interactive form. |

In the App Router: **SSG** = `export const dynamic = "force-static"` (+ `generateStaticParams` for dynamic routes), **ISR** = `export const revalidate = <seconds>`, **SSR** = `export const dynamic = "force-dynamic"`, **CSR** = a `"use client"` page that fetches in `useEffect`. Every page shows a small tag in the bottom-left corner with its rendering method and owner.

## 7. NestJS building blocks

### reviews-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/reviews/reviews.controller.ts` | ReviewsController under /api/reviews |
| Service | `src/reviews/reviews.service.ts` | feed() returns early on a matching If-None-Match without querying reviews |
| Module | `src/reviews/reviews.module.ts` | Review + FeedVersion models |
| Pipes | `src/reviews/clean-comment.pipe.ts` | CleanCommentPipe: whitespace, masks insults, de-duplicates tags |
| Interceptor | `src/reviews/etag.interceptor.ts` | ETagInterceptor: ETag header and 304 Not Modified |
| DTO | `src/reviews/reviews.dto.ts` | CreateReviewDto, ReplyDto |
| Guard | `src/reviews/review-eligibility.guard.ts` | Verified buyer: order exists, is yours, is delivered |

### ratings-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/ratings/ratings.controller.ts` | RatingsController under /api/ratings |
| Service | `src/ratings/ratings.service.ts` | Atomic $inc updates, Bayesian score, push to Restaurants |
| Module | `src/ratings/ratings.module.ts` | RatingAggregate model |
| Pipes | `src/ratings/parse-limit.pipe.ts` | ParseLimitPipe 1..50 |
| Interceptor | `src/ratings/etag.interceptor.ts` | ETag / 304 for the summary |
| DTO | `src/ratings/ratings.dto.ts` | AddRatingDto |
| Guard | `src/common/guards/internal-key.guard.ts` | InternalKeyGuard on /internal/add |

Shared infrastructure copied into each service under `src/common/`: `bootstrap.ts` (global ValidationPipe, AllExceptionsFilter, LoggingInterceptor, ResponseEnvelopeInterceptor, Swagger), `guards/` (JwtAuthGuard, RolesGuard, InternalKeyGuard), `decorators/` (@Roles, @CurrentUser, @SkipEnvelope), `pipes/parse-object-id.pipe.ts`, `http/internal-http.ts` (service-to-service client), `health/health.controller.ts`.

## 8. Integration with teammates' services

- **ReviewEligibilityGuard** calls **Orders (Member 2)** `GET /api/orders/internal/:id`: owner and delivered.
- Reviews calls **Ratings** `/internal/add`; Ratings calls **Restaurants (Member 1)** `POST /api/restaurants/internal/rating`.
- A restaurant reply notifies the author through **Notifications (Member 7)**.

Service-to-service calls go **directly** between services (not through the gateway) with `callService()` in `src/common/http/internal-http.ts` and the shared `x-internal-key` header, checked by `InternalKeyGuard`. The gateway removes that header from public traffic, so internal endpoints cannot be called from a browser. Base URLs come from environment variables (section 9).

## 9. Deployment

| Component | Platform | Online URL |
|---|---|---|
| reviews-service | Render (free web service, Node 22) | `https://sufra-reviews.onrender.com` (replace with your real URL) |
| ratings-service | Render (free web service, Node 22) | `https://sufra-ratings.onrender.com` (replace with your real URL) |
| API Gateway | Render | `https://sufra-gateway.onrender.com` |
| Frontend | Vercel | `https://<your-project>.vercel.app` |
| Databases | MongoDB Atlas (M0 free cluster) | one database per service |

**Environment variable names** (no secrets):

- `reviews-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`, `ORDERS_SERVICE_URL`, `RATINGS_SERVICE_URL`, `NOTIFICATIONS_SERVICE_URL`
- `ratings-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`, `RESTAURANTS_SERVICE_URL`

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

![21-reviews-ssr-short-polling](screenshots/21-reviews-ssr-short-polling.png)
*reviews ssr short polling*

![22-top-rated-isr](screenshots/22-top-rated-isr.png)
*top rated isr*

![23-review-guidelines-ssg](screenshots/23-review-guidelines-ssg.png)
*review guidelines ssg*

![24-my-reviews-csr](screenshots/24-my-reviews-csr.png)
*my reviews csr*
