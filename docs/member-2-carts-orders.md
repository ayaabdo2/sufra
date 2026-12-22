# Member 2 — Carts & Orders

> CS425 Team Project — **Sufra** (سُفرة), a service-oriented food delivery platform for Cairo  
> **Student:** `<name>`  **ID:** `<student id>`  
> **Services:** `carts-service`, `orders-service`  **Real-time feature:** HTTP long polling

## 1. Overview of my microservices

### carts-service  (port 4201, database `sufra_carts`)

One shopping cart per customer, limited to one restaurant at a time. Every summary is re-priced from the Menus Service and checks the coupon with the Promotions Service (Member 7), so the totals the customer sees are always the totals they will pay.

### orders-service  (port 4202, database `sufra_orders`)

Checkout and the order life cycle: placed, accepted, preparing, ready, picked up, delivered (or rejected / cancelled). Checkout is a small **saga** across six services; customers and kitchens follow status changes with **long polling**.

Both services are independent NestJS applications with their **own MongoDB database**, their own `package.json`, build and deployment. The frontend reaches them only through the API Gateway.

## 2. Architecture diagram

![Architecture](diagrams/member-2.png)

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
  CARTS[carts-service<br/>Member 2]:::mine
  ORDERS[orders-service<br/>Member 2]:::mine
  FE -->|HTTPS + long polling| GW
  GW --> CARTS
  GW -->|REST + long polling| ORDERS
  CARTS --> CDB[(sufra_carts)]
  ORDERS --> ODB[(sufra_orders)]
  ORDERS -->|cart| CARTS
  CARTS -->|prices| MENUS[menus / restaurants<br/>Member 1]:::mate
  ORDERS -->|quote, load| MENUS
  CARTS -->|validate coupon| PROMO[promotions-service<br/>Member 7]:::mate
  ORDERS -->|validate, redeem| PROMO
  ORDERS -->|debit / refund, card intent| PAY[wallet / payments<br/>Member 3]:::mate
  PAY -.->|signed webhook| ORDERS
  ORDERS -->|zone, dispatch| DEL[delivery-service<br/>Member 4]:::mate
  DEL -->|picked_up, delivered| ORDERS
  ORDERS -->|status| NOTIF[notifications-service<br/>Member 7]:::mate
```

Red = my services, green = teammates' services I integrate with, white = shared components (frontend, gateway, auth). Every service owns its database.

## 3. API endpoints

Every response uses one envelope: `{ "success": true, "service": "<name>", "data": …, "meta": { "durationMs", "timestamp" } }`; errors: `{ "success": false, "error": { "statusCode", "message", "path" } }`. Public paths go through the gateway (`http://localhost:4000` locally). Interactive Swagger docs: `http://localhost:<port>/docs`.

### carts-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| DELETE | `/api/carts/me` | Empty the cart | Customer JWT |
| POST | `/api/carts/me/items` | Add a dish (replace: true switches restaurant) | Customer JWT |
| PATCH | `/api/carts/me/items/<menuItemId>` | Change quantity (0 removes the line) | Customer JWT |
| PUT | `/api/carts/me/coupon` | Apply a coupon (CouponCodePipe: "try 123" -> "TRY123") | Customer JWT |
| GET | `/api/carts/me` | Priced summary: subtotal, delivery fee, discount, total | Customer JWT |
| GET | `/api/carts/internal/<customerId>` | Raw cart for the Orders Service | Internal key |

#### Request / response examples (captured from the running system)

**DELETE /api/carts/me** — Empty the cart

```http
DELETE /api/carts/me
Authorization: Bearer <jwt>
```

```json
200  X-Cart-Count: 0
{
  "success": true,
  "service": "carts-service",
  "data": {
    "userId": "6b21c6f1dcb79a50e3776b74",
    "restaurant": null,
    "items": [],
    "couponCode": null,
    "subtotal": 0,
    "deliveryFee": 0,
    "discount": 0,
    "total": 0,
    "minOrder": 0,
    "meetsMinimum": false,
    "couponError": null
  },
  "meta": {
    "durationMs": 5,
    "timestamp": "2026-12-15T23:06:47.356Z"
  }
}
```

**POST /api/carts/me/items** — Add a dish (replace: true switches restaurant)

```http
POST /api/carts/me/items
Authorization: Bearer <jwt>

{
  "menuItemId": "6b21c6f0b22bf64cd8a50386",
  "qty": 2,
  "replace": true
}
```

```json
201  X-Cart-Count: 2
{
  "success": true,
  "service": "carts-service",
  "data": {
    "userId": "6b21c6f1dcb79a50e3776b74",
    "restaurant": {
      "slug": "koshary-corner",
      "name": "Koshary Corner",
      "emoji": "🍲",
      "status": "busy",
      "etaMinutes": 20,
      "area": "Downtown"
    },
    "items": [
      {
        "menuItemId": "6b21c6f0b22bf64cd8a50386",
        "name": "Koshary Bowl (Medium)",
        "emoji": "🍲",
        "price": 45,
        "qty": 2,
        "lineTotal": 90
      }
    ],
    "couponCode": null,
    "couponTitle": null,
    "couponError": null,
    "subtotal": 90,
    "deliveryFee": 12,
    "discount": 0,
    "total": 102,
    "minOrder": 50,
    "meetsMinimum": true
  },
  "meta": {
    "durationMs": 20,
    "timestamp": "2026-12-15T23:06:47.379Z"
  }
}
```

**PATCH /api/carts/me/items/<menuItemId>** — Change quantity (0 removes the line)

```http
PATCH /api/carts/me/items/6b21c6f0b22bf64cd8a50386
Authorization: Bearer <jwt>

{
  "qty": 3
}
```

```json
200  X-Cart-Count: 3
{
  "success": true,
  "service": "carts-service",
  "data": {
    "userId": "6b21c6f1dcb79a50e3776b74",
    "restaurant": {
      "slug": "koshary-corner",
      "name": "Koshary Corner",
      "emoji": "🍲",
      "status": "busy",
      "etaMinutes": 20,
      "area": "Downtown"
    },
    "items": [
      {
        "menuItemId": "6b21c6f0b22bf64cd8a50386",
        "name": "Koshary Bowl (Medium)",
        "emoji": "🍲",
        "price": 45,
        "qty": 3,
        "lineTotal": 135
      }
    ],
    "couponCode": null,
    "couponTitle": null,
    "couponError": null,
    "subtotal": 135,
    "deliveryFee": 12,
    "discount": 0,
    "total": 147,
    "minOrder": 50,
    "meetsMinimum": true
  },
  "meta": {
    "durationMs": 9,
    "timestamp": "2026-12-15T23:06:47.391Z"
  }
}
```

**PUT /api/carts/me/coupon** — Apply a coupon (CouponCodePipe: "try 123" -> "TRY123")

```http
PUT /api/carts/me/coupon
Authorization: Bearer <jwt>

{
  "code": "try 359"
}
```

```json
200  X-Cart-Count: 3
{
  "success": true,
  "service": "carts-service",
  "data": {
    "userId": "6b21c6f1dcb79a50e3776b74",
    "restaurant": {
      "slug": "koshary-corner",
      "name": "Koshary Corner",
      "emoji": "🍲",
      "status": "busy",
      "etaMinutes": 20,
      "area": "Downtown"
    },
    "items": [
      {
        "menuItemId": "6b21c6f0b22bf64cd8a50386",
        "name": "Koshary Bowl (Medium)",
        "emoji": "🍲",
        "price": 45,
        "qty": 3,
        "lineTotal": 135
      }
    ],
    "couponCode": "TRY359",
    "couponTitle": "Docs demo 10%",
    "couponError": null,
    "subtotal": 135,
    "deliveryFee": 12,
    "discount": 14,
    "total": 133,
    "minOrder": 50,
    "meetsMinimum": true
  },
  "meta": {
    "durationMs": 17,
    "timestamp": "2026-12-15T23:06:47.411Z"
  }
}
```

**GET /api/carts/me** — Priced summary: subtotal, delivery fee, discount, total

```http
GET /api/carts/me
Authorization: Bearer <jwt>
```

```json
200  X-Cart-Count: 3
{
  "success": true,
  "service": "carts-service",
  "data": {
    "userId": "6b21c6f1dcb79a50e3776b74",
    "restaurant": {
      "slug": "koshary-corner",
      "name": "Koshary Corner",
      "emoji": "🍲",
      "status": "busy",
      "etaMinutes": 20,
      "area": "Downtown"
    },
    "items": [
      {
        "menuItemId": "6b21c6f0b22bf64cd8a50386",
        "name": "Koshary Bowl (Medium)",
        "emoji": "🍲",
        "price": 45,
        "qty": 3,
        "lineTotal": 135
      }
    ],
    "couponCode": "TRY359",
    "couponTitle": "Docs demo 10%",
    "couponError": null,
    "subtotal": 135,
    "deliveryFee": 12,
    "discount": 14,
    "total": 133,
    "minOrder": 50,
    "meetsMinimum": true
  },
  "meta": {
    "durationMs": 10,
    "timestamp": "2026-12-15T23:06:47.427Z"
  }
}
```

**GET /api/carts/internal/<customerId>** — Raw cart for the Orders Service

```http
GET /api/carts/internal/6b21c6f1dcb79a50e3776b74
x-internal-key: <INTERNAL_API_KEY>   (service-to-service, blocked at the gateway)
```

```json
200
{
  "success": true,
  "service": "carts-service",
  "data": {
    "userId": "6b21c6f1dcb79a50e3776b74",
    "restaurantSlug": "koshary-corner",
    "items": [
      {
        "menuItemId": "6b21c6f0b22bf64cd8a50386",
        "qty": 3
      }
    ],
    "couponCode": "TRY359"
  },
  "meta": {
    "durationMs": 2,
    "timestamp": "2026-12-15T23:06:47.431Z"
  }
}
```

### orders-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| POST | `/api/orders` | Checkout the cart (wallet or card) | Customer JWT |
| GET | `/api/orders/me` | My orders | Customer JWT |
| GET | `/api/orders/<newOrderId>` | One order (OrderAccessGuard: owner or staff) | Customer JWT |
| GET | `/api/orders/<newOrderId>/wait?version=1` | LONG POLL: held until the order changes (max 25 s) | Customer JWT |
| PATCH | `/api/orders/<newOrderId>/status` | Kitchen moves the order (accepted, preparing, ready, rejected) | Staff/Admin JWT |
| GET | `/api/orders/kitchen/queue` | Kitchen board: active orders | Staff/Admin JWT |
| GET | `/api/orders/kitchen/wait?since=0` | LONG POLL for the kitchen board (returns at once when something is newer than ?since) | Staff/Admin JWT |
| POST | `/api/orders/<newOrderId>/cancel` | Cancel and refund; only before the kitchen accepts, so here it answers 409 | Customer JWT |
| GET | `/api/orders/stats/popular` | Week stats for the ISR page | Public |
| GET | `/api/orders/stats/long-poll` | Requests currently waiting | Public |
| POST | `/api/orders/webhooks/payment` | Signed webhook from Payments (card orders) | Signed webhook |
| GET | `/api/orders/internal/<newOrderId>` | Order for other services (Reviews, Support, Tracking) | Internal key |
| POST | `/api/orders/internal/:id/delivery-status` | Delivery reports picked_up / delivered | Internal key |

#### Request / response examples (captured from the running system)

**POST /api/orders** — Checkout the cart (wallet or card)

```http
POST /api/orders
Authorization: Bearer <jwt>

{
  "paymentMethod": "wallet",
  "area": "Maadi",
  "address": "14 Road 9, 3rd floor",
  "notes": "No onions please"
}
```

```json
201
{
  "success": true,
  "service": "orders-service",
  "data": {
    "order": {
      "id": "6b21c807293a8dfa84add76e",
      "code": "RZMJ",
      "userId": "6b21c6f1dcb79a50e3776b74",
      "userName": "Demo Customer",
      "restaurantSlug": "koshary-corner",
      "restaurantName": "Koshary Corner",
      "pickup": {
        "x": 46,
        "y": 40
      },
      "dropoff": {
        "x": 62,
        "y": 87
      },
      "area": "Maadi",
      "address": "14 Road 9, 3rd floor",
      "items": [
        {
          "menuItemId": "6b21c6f0b22bf64cd8a50386",
          "name": "Koshary Bowl (Medium)",
          "emoji": "🍲",
          "price": 45,
          "qty": 3
        }
      ],
      "subtotal": 135,
      "deliveryFee": 12,
      "discount": 14,
      "couponCode": "TRY359",
      "total": 133,
      "…": "11 more fields"
    },
    "checkoutUrl": null
  },
  "meta": {
    "durationMs": 76,
    "timestamp": "2026-12-15T23:06:47.510Z"
  …
```

**GET /api/orders/me** — My orders

```http
GET /api/orders/me
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "orders-service",
  "data": [
    {
      "id": "6b21c807293a8dfa84add76e",
      "code": "RZMJ",
      "userId": "6b21c6f1dcb79a50e3776b74",
      "userName": "Demo Customer",
      "restaurantSlug": "koshary-corner",
      "restaurantName": "Koshary Corner",
      "pickup": {
        "x": 46,
        "y": 40
      },
      "dropoff": {
        "x": 62,
        "y": 87
      },
      "area": "Maadi",
      "address": "14 Road 9, 3rd floor",
      "items": [
        {
          "menuItemId": "6b21c6f0b22bf64cd8a50386",
          "name": "Koshary Bowl (Medium)",
          "emoji": "🍲",
          "price": 45,
          "qty": 3
        }
      ],
      "subtotal": 135,
      "deliveryFee": 12,
      "discount": 14,
      "couponCode": "TRY359",
      "total": 133,
      "…": "11 more fields"
    },
    {
      "id": "6b21c78d293a8dfa84add722",
      "code": "KVNV",
      "userId": "6b21c6f1dcb79a50e3776b74",
      "userName": "Demo Customer",
  …
```

**GET /api/orders/<newOrderId>** — One order (OrderAccessGuard: owner or staff)

```http
GET /api/orders/6b21c807293a8dfa84add76e
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "orders-service",
  "data": {
    "id": "6b21c807293a8dfa84add76e",
    "code": "RZMJ",
    "userId": "6b21c6f1dcb79a50e3776b74",
    "userName": "Demo Customer",
    "restaurantSlug": "koshary-corner",
    "restaurantName": "Koshary Corner",
    "pickup": {
      "x": 46,
      "y": 40
    },
    "dropoff": {
      "x": 62,
      "y": 87
    },
    "area": "Maadi",
    "address": "14 Road 9, 3rd floor",
    "items": [
      {
        "menuItemId": "6b21c6f0b22bf64cd8a50386",
        "name": "Koshary Bowl (Medium)",
        "emoji": "🍲",
        "price": 45,
        "qty": 3
      }
    ],
    "subtotal": 135,
    "deliveryFee": 12,
    "discount": 14,
    "couponCode": "TRY359",
    "total": 133,
    "…": "11 more fields"
  },
  "meta": {
    "durationMs": 0,
    "timestamp": "2026-12-15T23:06:47.548Z"
  }
}
```

**GET /api/orders/<newOrderId>/wait** — LONG POLL: held until the order changes (max 25 s)

```http
GET /api/orders/6b21c807293a8dfa84add76e/wait?version=1
Authorization: Bearer <jwt>
```

```json
200  X-Long-Poll-Held-Ms: 1508  (the request was held 1515 ms until the kitchen changed the status)
{
  "success": true,
  "service": "orders-service",
  "data": {
    "changed": true,
    "order": {
      "id": "6b21c807293a8dfa84add76e",
      "code": "RZMJ",
      "userId": "6b21c6f1dcb79a50e3776b74",
      "userName": "Demo Customer",
      "restaurantSlug": "koshary-corner",
      "restaurantName": "Koshary Corner",
      "pickup": {
        "x": 46,
        "y": 40
      },
      "dropoff": {
        "x": 62,
        "y": 87
      },
      "area": "Maadi",
      "address": "14 Road 9, 3rd floor",
      "items": [
        {
          "menuItemId": "6b21c6f0b22bf64cd8a50386",
          "name": "Koshary Bowl (Medium)",
          "emoji": "🍲",
          "price": 45,
          "qty": 3
        }
      ],
      "subtotal": 135,
      "deliveryFee": 12,
      "discount": 14,
      "couponCode": "TRY359",
      "total": 133,
      "…": "11 more fields"
    }
  },
  "meta": {
    "durationMs": 1508,
    "timestamp": "2026-12-15T23:06:49.064Z"
  …
```

**PATCH /api/orders/<newOrderId>/status** — Kitchen moves the order (accepted, preparing, ready, rejected)

```http
PATCH /api/orders/6b21c807293a8dfa84add76e/status
Authorization: Bearer <jwt>

{
  "status": "accepted"
}
```

```json
200
{
  "success": true,
  "service": "orders-service",
  "data": {
    "id": "6b21c807293a8dfa84add76e",
    "code": "RZMJ",
    "userId": "6b21c6f1dcb79a50e3776b74",
    "userName": "Demo Customer",
    "restaurantSlug": "koshary-corner",
    "restaurantName": "Koshary Corner",
    "pickup": {
      "x": 46,
      "y": 40
    },
    "dropoff": {
      "x": 62,
      "y": 87
    },
    "area": "Maadi",
    "address": "14 Road 9, 3rd floor",
    "items": [
      {
        "menuItemId": "6b21c6f0b22bf64cd8a50386",
        "name": "Koshary Bowl (Medium)",
        "emoji": "🍲",
        "price": 45,
        "qty": 3
      }
    ],
    "subtotal": 135,
    "deliveryFee": 12,
    "discount": 14,
    "couponCode": "TRY359",
    "total": 133,
    "…": "11 more fields"
  },
  "meta": {
    "durationMs": 8,
    "timestamp": "2026-12-15T23:06:49.064Z"
  }
}
```

**GET /api/orders/kitchen/queue** — Kitchen board: active orders

```http
GET /api/orders/kitchen/queue
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "orders-service",
  "data": {
    "boardVersion": 229,
    "orders": [
      {
        "id": "6b21c711293a8dfa84add6d3",
        "code": "ZMXD",
        "userId": "6b21c6f1dcb79a50e3776b74",
        "userName": "Demo Customer",
        "restaurantSlug": "burger-lab",
        "restaurantName": "Burger Lab",
        "pickup": {
          "x": 84,
          "y": 19
        },
        "dropoff": {
          "x": 61,
          "y": 83
        },
        "area": "Maadi",
        "address": "14 Road 9, 3rd floor",
        "items": [
          {
            "menuItemId": "6b21c6f0b22bf64cd8a5039e",
            "name": "Double Smash",
            "emoji": "🍔",
            "price": 175,
            "qty": 1
          }
        ],
        "subtotal": 175,
        "deliveryFee": 20,
        "discount": 0,
        "couponCode": null,
        "total": 195,
        "…": "11 more fields"
      },
      {
        "id": "6b21c711293a8dfa84add6d8",
        "code": "SKEH",
  …
```

**GET /api/orders/kitchen/wait** — LONG POLL for the kitchen board (returns at once when something is newer than ?since)

```http
GET /api/orders/kitchen/wait?since=0
Authorization: Bearer <jwt>
```

```json
200  X-Long-Poll-Held-Ms: 13
{
  "success": true,
  "service": "orders-service",
  "data": {
    "changed": true,
    "boardVersion": 229,
    "orders": [
      {
        "id": "6b21c711293a8dfa84add6d3",
        "code": "ZMXD",
        "userId": "6b21c6f1dcb79a50e3776b74",
        "userName": "Demo Customer",
        "restaurantSlug": "burger-lab",
        "restaurantName": "Burger Lab",
        "pickup": {
          "x": 84,
          "y": 19
        },
        "dropoff": {
          "x": 61,
          "y": 83
        },
        "area": "Maadi",
        "address": "14 Road 9, 3rd floor",
        "items": [
          {
            "menuItemId": "6b21c6f0b22bf64cd8a5039e",
            "name": "Double Smash",
            "emoji": "🍔",
            "price": 175,
            "qty": 1
          }
        ],
        "subtotal": 175,
        "deliveryFee": 20,
        "discount": 0,
        "couponCode": null,
        "total": 195,
        "…": "11 more fields"
      },
      {
        "id": "6b21c711293a8dfa84add6d8",
  …
```

**POST /api/orders/<newOrderId>/cancel** — Cancel and refund; only before the kitchen accepts, so here it answers 409

```http
POST /api/orders/6b21c807293a8dfa84add76e/cancel
Authorization: Bearer <jwt>
```

```json
409
{
  "success": false,
  "service": "orders-service",
  "error": {
    "statusCode": 409,
    "message": "The restaurant already accepted this order",
    "path": "/api/orders/6b21c807293a8dfa84add76e/cancel",
    "timestamp": "2026-12-15T23:06:49.106Z"
  }
}
```

**GET /api/orders/stats/popular** — Week stats for the ISR page

```http
GET /api/orders/stats/popular
```

```json
200
{
  "success": true,
  "service": "orders-service",
  "data": {
    "ordersThisWeek": 37,
    "deliveredThisWeek": 31,
    "averageDeliveryMinutes": 0,
    "topDishes": [
      {
        "menuItemId": "6b21c6f0b22bf64cd8a50393",
        "name": "Charcoal Chicken (Half)",
        "emoji": "🍗",
        "restaurantSlug": "nile-grill",
        "restaurantName": "Nile Grill",
        "qty": 5
      },
      {
        "menuItemId": "6b21c6f0b22bf64cd8a50386",
        "name": "Koshary Bowl (Medium)",
        "emoji": "🍲",
        "restaurantSlug": "koshary-corner",
        "restaurantName": "Koshary Corner",
        "qty": 5
      },
      "… (6 more)"
    ],
    "topRestaurants": [
      {
        "slug": "nile-grill",
        "name": "Nile Grill",
        "orders": 6
      },
      {
        "slug": "alex-fish-market",
        "name": "Alex Fish Market",
        "orders": 4
      },
      "… (3 more)"
    ],
    "generatedAt": "2026-12-15T23:06:49.125Z"
  },
  "meta": {
  …
```

**GET /api/orders/stats/long-poll** — Requests currently waiting

```http
GET /api/orders/stats/long-poll
```

```json
200
{
  "success": true,
  "service": "orders-service",
  "data": {
    "waitingLongPollRequests": 0,
    "boardVersion": 229
  },
  "meta": {
    "durationMs": 0,
    "timestamp": "2026-12-15T23:06:49.128Z"
  }
}
```

**POST /api/orders/webhooks/payment** — Signed webhook from Payments (card orders)

```http
POST /api/orders/webhooks/payment
content-type: application/json
x-sufra-signature: t=1797367729,v1=cce8375537…(HMAC-SHA256 of "t.rawBody" with WEBHOOK_SECRET)
x-sufra-event: payment.succeeded
x-sufra-delivery: evt_02f3842e…#1

{
  "id": "evt_02f3842e-f128-48ad-8bff-e72580a4f305",
  "type": "payment.succeeded",
  "createdAt": "2026-12-15T20:48:49.918Z",
  "data": { "paymentId": "6b21a7b0…", "reference": "SF-PAY-9C1D20AA", "status": "succeeded", "purpose": "order",
            "amount": 245, "currency": "EGP", "userId": "6b21a6b5…", "referenceIds": ["6b21a7af…"] }
}
```

```json
200 OK
{ "success": true, "service": "orders-service", "data": { "received": true, "orderId": "6b21a7af…", "status": "placed" } }

Same event again -> { "received": true, "ignored": true } (the order is no longer awaiting payment)
Wrong or old signature -> 401 { "success": false, "error": { "message": "Invalid webhook signature" } }
```

**GET /api/orders/internal/<newOrderId>** — Order for other services (Reviews, Support, Tracking)

```http
GET /api/orders/internal/6b21c807293a8dfa84add76e
x-internal-key: <INTERNAL_API_KEY>   (service-to-service, blocked at the gateway)
```

```json
200
{
  "success": true,
  "service": "orders-service",
  "data": {
    "id": "6b21c807293a8dfa84add76e",
    "code": "RZMJ",
    "userId": "6b21c6f1dcb79a50e3776b74",
    "userName": "Demo Customer",
    "restaurantSlug": "koshary-corner",
    "restaurantName": "Koshary Corner",
    "pickup": {
      "x": 46,
      "y": 40
    },
    "dropoff": {
      "x": 62,
      "y": 87
    },
    "area": "Maadi",
    "address": "14 Road 9, 3rd floor",
    "items": [
      {
        "menuItemId": "6b21c6f0b22bf64cd8a50386",
        "name": "Koshary Bowl (Medium)",
        "emoji": "🍲",
        "price": 45,
        "qty": 3
      }
    ],
    "subtotal": 135,
    "deliveryFee": 12,
    "discount": 14,
    "couponCode": "TRY359",
    "total": 133,
    "…": "11 more fields"
  },
  "meta": {
    "durationMs": 4,
    "timestamp": "2026-12-15T23:06:49.135Z"
  }
}
```

**POST /api/orders/internal/:id/delivery-status** — Delivery reports picked_up / delivered

```http
POST /api/orders/internal/6b21a70d…/delivery-status   (x-internal-key)

{ "status": "picked_up" }
```

```json
200 OK
{ "success": true, "data": { "id": "6b21a70d…", "code": "ZQTQ", "status": "picked_up", "statusText": "Your courier picked up the food", "version": 6, … } }

…and the customer's waiting long-poll request is answered at the same moment.
```

## 4. Database schemas

### Database `sufra_carts` (carts-service)

**Collection `carts`**

| Field | Type / notes |
|---|---|
| `userId` | string, unique (one cart per customer) |
| `restaurantSlug / restaurantName` | string or null (a cart holds one restaurant) |
| `items` | array of { menuItemId, name, emoji, price, qty } |
| `couponCode` | string or null |
| `updatedAt` | timestamp |

### Database `sufra_orders` (orders-service)

**Collection `orders`**

| Field | Type / notes |
|---|---|
| `code` | string, 4 characters shown to people (e.g. K7QX) |
| `userId / userName` | customer |
| `restaurantSlug / restaurantName` | restaurant |
| `pickup / dropoff` | { x, y } on the city grid |
| `items` | array of { menuItemId, name, emoji, price, qty } (prices from the Menus quote) |
| `subtotal / deliveryFee / discount / total` | number (EGP) |
| `couponCode` | string or null |
| `paymentMethod` | wallet | card |
| `paymentId` | string or null (Payments Service) |
| `area / address / notes` | delivery details |
| `status` | awaiting_payment | placed | accepted | preparing | ready | picked_up | delivered | rejected | cancelled |
| `history` | array of { status, at, by } |
| `version` | number, +1 on every change (what long polling waits on) |
| `courier` | { id, name, vehicle } or null |
| `etaMinutes` | number |
| `deliveredAt` | date or null |

## 5. Real-time feature

**Method:** HTTP long polling

**Why this method:** A customer waits minutes between status changes. Short polling would ask hundreds of times for nothing; long polling sends one request that the server holds open until the order actually changes, then answers at once. It needs nothing but HTTP, so it works through every proxy and on any device.

**Event flow:**

1. The order page calls GET /api/orders/:id/wait?version=N with the version it already has.
2. If the order is already newer, the server answers immediately; otherwise it registers a waiter on OrderEventsService (EventEmitter) and holds the request up to 25 s.
3. Staff press "Start cooking" on /kitchen, which calls PATCH /api/orders/:id/status; the service saves, bumps `version` and emits `order:<id>`.
4. The waiting request is answered within milliseconds with { changed: true, order } and X-Long-Poll-Held-Ms tells how long it waited. After 25 s with no change it answers { changed: false } and the client asks again.
5. The kitchen board does the same with GET /api/orders/kitchen/wait?since=N for every restaurant.

**How to test it:**

- Log in as customer@sufra.app, order something and stay on /orders/<id>.
- In another window log in as staff@sufra.app, open /kitchen and accept, start cooking, mark ready.
- The customer page moves step by step instantly; the counter under it shows the long-poll requests.
- Terminal: `curl -H "Authorization: Bearer <jwt>" "http://localhost:4000/api/orders/<id>/wait?version=1"` hangs until you change the status.

## 6. Next.js pages and rendering methods

| Page | Method | Why |
|---|---|---|
| `/cart` | CSR | Private and changes on every click. |
| `/orders` | CSR | Private order history. |
| `/orders/[id]` | SSR + long polling | The first paint shows the exact current status (cookie read on the server), then long polling keeps it current. |
| `/kitchen` | CSR + long polling | Staff tool, highly interactive. |
| `/popular` | ISR (60 s) | Statistics only need to be roughly current. |
| `/how-ordering-works` | SSG | Fixed explanation. |

In the App Router: **SSG** = `export const dynamic = "force-static"` (+ `generateStaticParams` for dynamic routes), **ISR** = `export const revalidate = <seconds>`, **SSR** = `export const dynamic = "force-dynamic"`, **CSR** = a `"use client"` page that fetches in `useEffect`. Every page shows a small tag in the bottom-left corner with its rendering method and owner.

## 7. NestJS building blocks

### carts-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/carts/carts.controller.ts` | CartsController under /api/carts |
| Service | `src/carts/carts.service.ts` | One-restaurant rule (409 unless replace), pricing with Menus + Restaurants + Promotions |
| Module | `src/carts/carts.module.ts` | Cart model, sufra_carts |
| Pipes | `src/carts/coupon-code.pipe.ts` | CouponCodePipe normalises the code |
| Interceptor | `src/carts/cart-count.interceptor.ts` | CartCountInterceptor adds X-Cart-Count and no-store |
| DTO | `src/carts/carts.dto.ts` | AddItemDto, SetQtyDto, CouponDto |
| Guard | `src/common/guards/*` | JwtAuthGuard on /me, InternalKeyGuard on /internal |

### orders-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/orders/orders.controller.ts` | REST + long-poll endpoints + webhook receiver |
| Service | `src/orders/orders.service.ts, order-events.service.ts` | Checkout saga with compensation (order deleted if the debit fails), refunds on reject / cancel; EventEmitter that wakes waiting requests |
| Module | `src/orders/orders.module.ts` | Order model, sufra_orders, rawBody for webhooks |
| Pipes | `src/orders/parse-version.pipe.ts` | ParseVersionPipe for ?version= / ?since= |
| Interceptor | `src/orders/long-poll.interceptor.ts` | LongPollInterceptor: no-store + X-Long-Poll-Held-Ms header |
| DTO | `src/orders/orders.dto.ts` | CheckoutDto, KitchenStatusDto, DeliveryStatusDto, PaymentWebhookDto |
| Guard | `src/orders/order-access.guard.ts, webhook-signature.guard.ts` | OrderAccessGuard (owner or staff); WebhookSignatureGuard checks the HMAC from Payments |

Shared infrastructure copied into each service under `src/common/`: `bootstrap.ts` (global ValidationPipe, AllExceptionsFilter, LoggingInterceptor, ResponseEnvelopeInterceptor, Swagger), `guards/` (JwtAuthGuard, RolesGuard, InternalKeyGuard), `decorators/` (@Roles, @CurrentUser, @SkipEnvelope), `pipes/parse-object-id.pipe.ts`, `http/internal-http.ts` (service-to-service client), `health/health.controller.ts`.

## 8. Integration with teammates' services

- Checkout saga: **Carts** (cart) -> **Restaurants (M1)** (open, fee, minimum) -> **Menus (M1)** quote -> **Promotions (M7)** validate coupon -> **Delivery (M4)** zone and dropoff point -> save the order -> **Wallet (M3)** debit, or **Payments (M3)** card intent. If the debit fails, the order is deleted again (compensation: no money, no order); a rejected or cancelled order is refunded to the wallet with a unique reference.
- After placing: clears the cart, reports sales to **Menus**, +1 kitchen load to **Restaurants**, redeems the coupon at **Promotions**, and notifies the customer through **Notifications (M7)**.
- On "ready": **Delivery (M4)** `POST /api/delivery/internal/jobs` dispatches the nearest courier.
- Is called by **Delivery (M4)** for picked_up / delivered, and by **Reviews (M5)**, **Support (M6)** and **Tracking (M4)** through `GET /api/orders/internal/:id`.

Service-to-service calls go **directly** between services (not through the gateway) with `callService()` in `src/common/http/internal-http.ts` and the shared `x-internal-key` header, checked by `InternalKeyGuard`. The gateway removes that header from public traffic, so internal endpoints cannot be called from a browser. Base URLs come from environment variables (section 9).

## 9. Deployment

| Component | Platform | Online URL |
|---|---|---|
| carts-service | Render (free web service, Node 22) | `https://sufra-carts.onrender.com` (replace with your real URL) |
| orders-service | Render (free web service, Node 22) | `https://sufra-orders.onrender.com` (replace with your real URL) |
| API Gateway | Render | `https://sufra-gateway.onrender.com` |
| Frontend | Vercel | `https://<your-project>.vercel.app` |
| Databases | MongoDB Atlas (M0 free cluster) | one database per service |

**Environment variable names** (no secrets):

- `carts-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`, `MENUS_SERVICE_URL`, `RESTAURANTS_SERVICE_URL`, `PROMOTIONS_SERVICE_URL`
- `orders-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`, `WEBHOOK_SECRET`, `CARTS_SERVICE_URL`, `RESTAURANTS_SERVICE_URL`, `MENUS_SERVICE_URL`, `PROMOTIONS_SERVICE_URL`, `PAYMENTS_SERVICE_URL`, `WALLET_SERVICE_URL`, `DELIVERY_SERVICE_URL`, `NOTIFICATIONS_SERVICE_URL`, `PUBLIC_URL` (optional, defaults to RENDER_EXTERNAL_URL)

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

![06-cart-csr](screenshots/06-cart-csr.png)
*cart csr*

![07-orders-csr](screenshots/07-orders-csr.png)
*orders csr*

![08-order-tracker-long-polling](screenshots/08-order-tracker-long-polling.png)
*order tracker long polling*

![09-kitchen-long-polling](screenshots/09-kitchen-long-polling.png)
*kitchen long polling*

![10-popular-isr](screenshots/10-popular-isr.png)
*popular isr*

![11-how-ordering-works-ssg](screenshots/11-how-ordering-works-ssg.png)
*how ordering works ssg*
