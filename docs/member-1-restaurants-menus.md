# Member 1 — Restaurants & Menus

> CS425 Team Project — **Sufra** (سُفرة), a service-oriented food delivery platform for Cairo  
> **Student:** `<name>`  **ID:** `<student id>`  
> **Services:** `restaurants-service`, `menus-service`  **Real-time feature:** Server-Sent Events (SSE)

## 1. Overview of my microservices

### restaurants-service  (port 4101, database `sufra_restaurants`)

The restaurant directory and the **live kitchen status** of every restaurant: open / busy / closed, active orders in the kitchen and the estimated delivery time. When the Orders Service (Member 2) reports that a kitchen got busier, the status and ETA are recalculated and pushed to every open browser over Server-Sent Events.

### menus-service  (port 4102, database `sufra_menus`)

Menus of every restaurant: dishes grouped in sections (mains, sides, drinks, desserts), availability and popularity. It is the **price authority**: the Orders Service asks it for an authoritative quote at checkout so a customer can never change a price in the browser.

Both services are independent NestJS applications with their **own MongoDB database**, their own `package.json`, build and deployment. The frontend reaches them only through the API Gateway.

## 2. Architecture diagram

![Architecture](diagrams/member-1.png)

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
  RESTAURANTS[restaurants-service<br/>Member 1]:::mine
  MENUS[menus-service<br/>Member 1]:::mine
  FE -->|HTTPS + SSE| GW
  GW -->|REST + SSE| RESTAURANTS
  GW --> MENUS
  RESTAURANTS --> RDB[(sufra_restaurants)]
  MENUS --> MDB[(sufra_menus)]
  ORDERS[orders-service<br/>Member 2]:::mate -->|kitchen load +1/-1| RESTAURANTS
  ORDERS -->|price quote, sales| MENUS
  CARTS[carts-service<br/>Member 2]:::mate -->|dish + restaurant| MENUS
  RATINGS[ratings-service<br/>Member 5]:::mate -->|new average| RESTAURANTS
```

Red = my services, green = teammates' services I integrate with, white = shared components (frontend, gateway, auth). Every service owns its database.

## 3. API endpoints

Every response uses one envelope: `{ "success": true, "service": "<name>", "data": …, "meta": { "durationMs", "timestamp" } }`; errors: `{ "success": false, "error": { "statusCode", "message", "path" } }`. Public paths go through the gateway (`http://localhost:4000` locally). Interactive Swagger docs: `http://localhost:<port>/docs`.

### restaurants-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/restaurants` | List restaurants (open first, then busy, then closed) | Public |
| GET | `/api/restaurants?cuisine=Egyptian` | Filter by cuisine (ParseCuisinePipe, case-insensitive) | Public |
| GET | `/api/restaurants/cuisines` | Cuisines with restaurant counts (used by the SSG page) | Public |
| GET | `/api/restaurants/koshary-corner` | One restaurant by slug or id | Public |
| GET | `/api/restaurants/live/stream` | SSE stream: status of every restaurant | Public |
| GET | `/api/restaurants/koshary-corner/stream` | SSE stream for one restaurant | Public |
| GET | `/api/restaurants/live/stats` | Number of open SSE connections | Public |
| PATCH | `/api/restaurants/koshary-corner/status` | Set open / busy / closed, or "auto" (kitchen load decides) | Staff/Admin JWT |
| POST | `/api/restaurants` | Create a restaurant | Admin JWT |
| DELETE | `/api/restaurants/<newSlug>` | Delete a restaurant | Admin JWT |
| POST | `/api/restaurants/internal/load` | Orders Service reports +1 / -1 order in the kitchen | Internal key |
| POST | `/api/restaurants/internal/rating` | Ratings Service pushes the new average | Internal key |

#### Request / response examples (captured from the running system)

**GET /api/restaurants** — List restaurants (open first, then busy, then closed)

```http
GET /api/restaurants
```

```json
200
{
  "success": true,
  "service": "restaurants-service",
  "data": [
    {
      "id": "6b21c6f0e1e6bf7e550ffe81",
      "slug": "koshary-corner",
      "name": "Koshary Corner",
      "tagline": "The Cairo classic, layered properly",
      "cuisine": "egyptian",
      "area": "Downtown",
      "address": "18 Mohamed Farid St.",
      "location": {
        "x": 46,
        "y": 40
      },
      "emoji": "🍲",
      "color": "#e5372a",
      "status": "open",
      "manualStatus": false,
      "activeOrders": 0,
      "etaMinutes": 20,
      "deliveryFee": 12,
      "minOrder": 50,
      "…": "4 more fields"
    },
    {
      "id": "6b21c6f0e1e6bf7e550ffe89",
      "slug": "green-bowl",
      "name": "Green Bowl",
      "tagline": "Salads and grain bowls that actually fill you",
      "cuisine": "healthy",
      "area": "Garden City",
      "address": "Kasr El Ainy St.",
      "location": {
        "x": 48,
        "y": 58
      },
      "emoji": "🥗",
      "color": "#2f6b3a",
      "status": "open",
      "manualStatus": false,
  …
```

**GET /api/restaurants** — Filter by cuisine (ParseCuisinePipe, case-insensitive)

```http
GET /api/restaurants?cuisine=Egyptian
```

```json
200
{
  "success": true,
  "service": "restaurants-service",
  "data": [
    {
      "id": "6b21c6f0e1e6bf7e550ffe81",
      "slug": "koshary-corner",
      "name": "Koshary Corner",
      "tagline": "The Cairo classic, layered properly",
      "cuisine": "egyptian",
      "area": "Downtown",
      "address": "18 Mohamed Farid St.",
      "location": {
        "x": 46,
        "y": 40
      },
      "emoji": "🍲",
      "color": "#e5372a",
      "status": "open",
      "manualStatus": false,
      "activeOrders": 0,
      "etaMinutes": 20,
      "deliveryFee": 12,
      "minOrder": 50,
      "…": "4 more fields"
    },
    {
      "id": "6b21c6f0e1e6bf7e550ffe82",
      "slug": "hawawshi-house",
      "name": "Hawawshi House",
      "tagline": "Crispy baladi bread, spiced beef",
      "cuisine": "egyptian",
      "area": "Dokki",
      "address": "7 Mesaha Sq.",
      "location": {
        "x": 22,
        "y": 52
      },
      "emoji": "🥙",
      "color": "#b45309",
      "status": "open",
      "manualStatus": false,
  …
```

**GET /api/restaurants/cuisines** — Cuisines with restaurant counts (used by the SSG page)

```http
GET /api/restaurants/cuisines
```

```json
200
{
  "success": true,
  "service": "restaurants-service",
  "data": [
    {
      "cuisine": "egyptian",
      "restaurants": 2
    },
    {
      "cuisine": "grill",
      "restaurants": 1
    },
    "… (6 more)"
  ],
  "meta": {
    "durationMs": 2,
    "timestamp": "2026-12-15T23:06:42.214Z"
  }
}
```

**GET /api/restaurants/koshary-corner** — One restaurant by slug or id

```http
GET /api/restaurants/koshary-corner
```

```json
200
{
  "success": true,
  "service": "restaurants-service",
  "data": {
    "id": "6b21c6f0e1e6bf7e550ffe81",
    "slug": "koshary-corner",
    "name": "Koshary Corner",
    "tagline": "The Cairo classic, layered properly",
    "cuisine": "egyptian",
    "area": "Downtown",
    "address": "18 Mohamed Farid St.",
    "location": {
      "x": 46,
      "y": 40
    },
    "emoji": "🍲",
    "color": "#e5372a",
    "status": "open",
    "manualStatus": false,
    "activeOrders": 0,
    "etaMinutes": 20,
    "deliveryFee": 12,
    "minOrder": 50,
    "…": "4 more fields"
  },
  "meta": {
    "durationMs": 2,
    "timestamp": "2026-12-15T23:06:42.219Z"
  }
}
```

**GET /api/restaurants/live/stream** — SSE stream: status of every restaurant

```http
GET /api/restaurants/live/stream
Accept: text/event-stream
```

```json
200 OK  (Content-Type: text/event-stream)


event: snapshot
id: 1
data: [{"id":"6b21c6f0e1e6bf7e550ffe81","slug":"koshary-corner","name":"Koshary Corner","tagline":"The Cairo classic, layered properly","cuisine":"egyptian","area":"Downtown","address":"18 Mohamed Farid St.","location":{"x":46,"y":40},"emoji":"🍲","color":"#e5372a","status":"open","manualStatus":false,"activeOrders":0,"etaMinutes":20,"deliveryFee":12,"minOrder":50,"rating":{"average":5,"count":2},"tags":["vegetarian","budget"]},{"id":"6b21c6f0e1e6bf7e550ffe89","slug":"green-bowl","name":"Green Bowl","tagline":"Salads and grain bowls…

… the stream stays open; a `ping` heartbeat every 15 s
```

**GET /api/restaurants/koshary-corner/stream** — SSE stream for one restaurant

```http
GET /api/restaurants/koshary-corner/stream
Accept: text/event-stream
```

```json
200 OK  (Content-Type: text/event-stream)


event: snapshot
id: 1
data: {"id":"6b21c6f0e1e6bf7e550ffe81","slug":"koshary-corner","name":"Koshary Corner","tagline":"The Cairo classic, layered properly","cuisine":"egyptian","area":"Downtown","address":"18 Mohamed Farid St.","location":{"x":46,"y":40},"emoji":"🍲","color":"#e5372a","status":"open","manualStatus":false,"activeOrders":0,"etaMinutes":20,"deliveryFee":12,"minOrder":50,"rating":{"average":5,"count":2},"tags":["vegetarian","budget"]}

… the stream stays open; a `ping` heartbeat every 15 s
```

**GET /api/restaurants/live/stats** — Number of open SSE connections

```http
GET /api/restaurants/live/stats
```

```json
200
{
  "success": true,
  "service": "restaurants-service",
  "data": {
    "sseConnections": 0
  },
  "meta": {
    "durationMs": 0,
    "timestamp": "2026-12-15T23:06:47.247Z"
  }
}
```

**PATCH /api/restaurants/koshary-corner/status** — Set open / busy / closed, or "auto" (kitchen load decides)

```http
PATCH /api/restaurants/koshary-corner/status
Authorization: Bearer <jwt>

{
  "status": "busy"
}
```

```json
200
{
  "success": true,
  "service": "restaurants-service",
  "data": {
    "id": "6b21c6f0e1e6bf7e550ffe81",
    "slug": "koshary-corner",
    "name": "Koshary Corner",
    "tagline": "The Cairo classic, layered properly",
    "cuisine": "egyptian",
    "area": "Downtown",
    "address": "18 Mohamed Farid St.",
    "location": {
      "x": 46,
      "y": 40
    },
    "emoji": "🍲",
    "color": "#e5372a",
    "status": "busy",
    "manualStatus": true,
    "activeOrders": 0,
    "etaMinutes": 20,
    "deliveryFee": 12,
    "minOrder": 50,
    "…": "4 more fields"
  },
  "meta": {
    "durationMs": 5,
    "timestamp": "2026-12-15T23:06:47.255Z"
  }
}
```

**POST /api/restaurants** — Create a restaurant

```http
POST /api/restaurants
Authorization: Bearer <jwt>

{
  "slug": "docs-demo-446",
  "name": "Tahrir Tabbouleh",
  "tagline": "Levantine salads and wraps",
  "cuisine": "healthy",
  "area": "Downtown",
  "address": "12 Talaat Harb St.",
  "location": {
    "x": 44,
    "y": 44
  },
  "emoji": "🥙"
}
```

```json
201
{
  "success": true,
  "service": "restaurants-service",
  "data": {
    "id": "6b21c807e1e6bf7e55100011",
    "slug": "docs-demo-446",
    "name": "Tahrir Tabbouleh",
    "tagline": "Levantine salads and wraps",
    "cuisine": "healthy",
    "area": "Downtown",
    "address": "12 Talaat Harb St.",
    "location": {
      "x": 44,
      "y": 44
    },
    "emoji": "🥙",
    "color": "#e5372a",
    "status": "open",
    "manualStatus": false,
    "activeOrders": 0,
    "etaMinutes": 25,
    "deliveryFee": 15,
    "minOrder": 50,
    "…": "4 more fields"
  },
  "meta": {
    "durationMs": 4,
    "timestamp": "2026-12-15T23:06:47.262Z"
  }
}
```

**DELETE /api/restaurants/<newSlug>** — Delete a restaurant

```http
DELETE /api/restaurants/docs-demo-446
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "restaurants-service",
  "data": {
    "deleted": true,
    "slug": "docs-demo-446"
  },
  "meta": {
    "durationMs": 5,
    "timestamp": "2026-12-15T23:06:47.270Z"
  }
}
```

**POST /api/restaurants/internal/load** — Orders Service reports +1 / -1 order in the kitchen

```http
POST /api/restaurants/internal/load   (x-internal-key)

{ "slug": "koshary-corner", "delta": 1 }
```

```json
200 OK
{ "success": true, "data": { "slug": "koshary-corner", "status": "open", "activeOrders": 3, "etaMinutes": 29, "etaLabel": "29–39 min" } }

…and every SSE client receives  event: status  data: { "slug": "koshary-corner", "status": "open", "activeOrders": 3, "etaMinutes": 29 }
```

**POST /api/restaurants/internal/rating** — Ratings Service pushes the new average

```http
POST /api/restaurants/internal/rating   (x-internal-key)

{ "slug": "koshary-corner", "average": 4.7, "count": 3 }
```

```json
200 OK
{ "success": true, "data": { "slug": "koshary-corner", "rating": { "average": 4.7, "count": 3 } } }
```

### menus-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/menus/restaurant/koshary-corner` | Menu grouped by section | Public |
| GET | `/api/menus/restaurant/koshary-corner?section=drinks` | One section only (ParseSectionPipe) | Public |
| GET | `/api/menus/search?q=koshary` | Search dishes across restaurants | Public |
| GET | `/api/menus/popular` | Most ordered dishes | Public |
| GET | `/api/menus/items/<menuItemId>` | One dish | Public |
| POST | `/api/menus/items` | Add a dish | Admin JWT |
| PATCH | `/api/menus/items/<newMenuId>` | Change price or mark sold out | Staff/Admin JWT |
| DELETE | `/api/menus/items/<newMenuId>` | Remove a dish | Admin JWT |
| POST | `/api/menus/internal/quote` | Authoritative prices for a cart (called by Orders) | Internal key |
| POST | `/api/menus/internal/sales` | Orders reports sold quantities (popularity) | Internal key |

#### Request / response examples (captured from the running system)

**GET /api/menus/restaurant/koshary-corner** — Menu grouped by section

```http
GET /api/menus/restaurant/koshary-corner
```

```json
200
{
  "success": true,
  "service": "menus-service",
  "data": [
    {
      "section": "mains",
      "items": [
        {
          "id": "6b21c6f0b22bf64cd8a50386",
          "restaurantSlug": "koshary-corner",
          "name": "Koshary Bowl (Medium)",
          "description": "Rice, lentils, pasta and chickpeas with crispy onions and spicy tomato sauce.",
          "section": "mains",
          "price": 45,
          "emoji": "🍲",
          "available": true,
          "popular": true,
          "ordersCount": 2,
          "priceLabel": "EGP 45"
        },
        {
          "id": "6b21c6f0b22bf64cd8a50387",
          "restaurantSlug": "koshary-corner",
          "name": "Koshary Bowl (Large)",
          "description": "The big one, with extra daqqa and garlic vinegar.",
          "section": "mains",
          "price": 65,
          "emoji": "🍲",
          "available": true,
          "popular": true,
          "ordersCount": 2,
          "priceLabel": "EGP 65"
        },
        "… (1 more)"
      ]
    },
    {
      "section": "sides",
      "items": [
        {
          "id": "6b21c6f0b22bf64cd8a50389",
          "restaurantSlug": "koshary-corner",
  …
```

**GET /api/menus/restaurant/koshary-corner** — One section only (ParseSectionPipe)

```http
GET /api/menus/restaurant/koshary-corner?section=drinks
```

```json
200
{
  "success": true,
  "service": "menus-service",
  "data": [
    {
      "section": "drinks",
      "items": [
        {
          "id": "6b21c6f0b22bf64cd8a5038b",
          "restaurantSlug": "koshary-corner",
          "name": "Lemon Mint",
          "description": "Fresh lemon with mint, ice cold.",
          "section": "drinks",
          "price": 25,
          "emoji": "🍋",
          "available": true,
          "popular": false,
          "ordersCount": 0,
          "priceLabel": "EGP 25"
        }
      ]
    }
  ],
  "meta": {
    "durationMs": 8,
    "timestamp": "2026-12-15T23:06:47.290Z"
  }
}
```

**GET /api/menus/search** — Search dishes across restaurants

```http
GET /api/menus/search?q=koshary
```

```json
200
{
  "success": true,
  "service": "menus-service",
  "data": [
    {
      "id": "6b21c6f0b22bf64cd8a50386",
      "restaurantSlug": "koshary-corner",
      "name": "Koshary Bowl (Medium)",
      "description": "Rice, lentils, pasta and chickpeas with crispy onions and spicy tomato sauce.",
      "section": "mains",
      "price": 45,
      "emoji": "🍲",
      "available": true,
      "popular": true,
      "ordersCount": 2,
      "priceLabel": "EGP 45"
    },
    {
      "id": "6b21c6f0b22bf64cd8a50387",
      "restaurantSlug": "koshary-corner",
      "name": "Koshary Bowl (Large)",
      "description": "The big one, with extra daqqa and garlic vinegar.",
      "section": "mains",
      "price": 65,
      "emoji": "🍲",
      "available": true,
      "popular": true,
      "ordersCount": 2,
      "priceLabel": "EGP 65"
    },
    "… (1 more)"
  ],
  "meta": {
    "durationMs": 6,
    "timestamp": "2026-12-15T23:06:47.299Z"
  }
}
```

**GET /api/menus/popular** — Most ordered dishes

```http
GET /api/menus/popular
```

```json
200
{
  "success": true,
  "service": "menus-service",
  "data": [
    {
      "id": "6b21c6f0b22bf64cd8a50393",
      "restaurantSlug": "nile-grill",
      "name": "Charcoal Chicken (Half)",
      "description": "Marinated overnight, grilled on charcoal.",
      "section": "mains",
      "price": 190,
      "emoji": "🍗",
      "available": true,
      "popular": true,
      "ordersCount": 5,
      "priceLabel": "EGP 190"
    },
    {
      "id": "6b21c6f0b22bf64cd8a5038d",
      "restaurantSlug": "hawawshi-house",
      "name": "Cheese Hawawshi",
      "description": "With mozzarella and roumy cheese.",
      "section": "mains",
      "price": 115,
      "emoji": "🧀",
      "available": true,
      "popular": true,
      "ordersCount": 3,
      "priceLabel": "EGP 115"
    },
    "… (6 more)"
  ],
  "meta": {
    "durationMs": 6,
    "timestamp": "2026-12-15T23:06:47.308Z"
  }
}
```

**GET /api/menus/items/<menuItemId>** — One dish

```http
GET /api/menus/items/6b21c6f0b22bf64cd8a50386
```

```json
200
{
  "success": true,
  "service": "menus-service",
  "data": {
    "id": "6b21c6f0b22bf64cd8a50386",
    "restaurantSlug": "koshary-corner",
    "name": "Koshary Bowl (Medium)",
    "description": "Rice, lentils, pasta and chickpeas with crispy onions and spicy tomato sauce.",
    "section": "mains",
    "price": 45,
    "emoji": "🍲",
    "available": true,
    "popular": true,
    "ordersCount": 2,
    "priceLabel": "EGP 45"
  },
  "meta": {
    "durationMs": 1,
    "timestamp": "2026-12-15T23:06:47.312Z"
  }
}
```

**POST /api/menus/items** — Add a dish

```http
POST /api/menus/items
Authorization: Bearer <jwt>

{
  "restaurantSlug": "koshary-corner",
  "name": "Koshary Family Box",
  "description": "Feeds four, with extra onions and two sauces.",
  "section": "mains",
  "price": 160,
  "emoji": "🍲"
}
```

```json
201
{
  "success": true,
  "service": "menus-service",
  "data": {
    "id": "6b21c807b22bf64cd8a50472",
    "restaurantSlug": "koshary-corner",
    "name": "Koshary Family Box",
    "description": "Feeds four, with extra onions and two sauces.",
    "section": "mains",
    "price": 160,
    "emoji": "🍲",
    "available": true,
    "popular": false,
    "ordersCount": 0,
    "priceLabel": "EGP 160"
  },
  "meta": {
    "durationMs": 6,
    "timestamp": "2026-12-15T23:06:47.323Z"
  }
}
```

**PATCH /api/menus/items/<newMenuId>** — Change price or mark sold out

```http
PATCH /api/menus/items/6b21c807b22bf64cd8a50472
Authorization: Bearer <jwt>

{
  "available": false
}
```

```json
200
{
  "success": true,
  "service": "menus-service",
  "data": {
    "id": "6b21c807b22bf64cd8a50472",
    "restaurantSlug": "koshary-corner",
    "name": "Koshary Family Box",
    "description": "Feeds four, with extra onions and two sauces.",
    "section": "mains",
    "price": 160,
    "emoji": "🍲",
    "available": false,
    "popular": false,
    "ordersCount": 0,
    "priceLabel": "EGP 160"
  },
  "meta": {
    "durationMs": 4,
    "timestamp": "2026-12-15T23:06:47.331Z"
  }
}
```

**DELETE /api/menus/items/<newMenuId>** — Remove a dish

```http
DELETE /api/menus/items/6b21c807b22bf64cd8a50472
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "menus-service",
  "data": {
    "deleted": true,
    "id": "6b21c807b22bf64cd8a50472"
  },
  "meta": {
    "durationMs": 3,
    "timestamp": "2026-12-15T23:06:47.337Z"
  }
}
```

**POST /api/menus/internal/quote** — Authoritative prices for a cart (called by Orders)

```http
POST /api/menus/internal/quote
x-internal-key: <INTERNAL_API_KEY>   (service-to-service, blocked at the gateway)

{
  "restaurantSlug": "koshary-corner",
  "items": [
    {
      "menuItemId": "6b21c6f0b22bf64cd8a50386",
      "qty": 2
    }
  ]
}
```

```json
200
{
  "success": true,
  "service": "menus-service",
  "data": {
    "restaurantSlug": "koshary-corner",
    "lines": [
      {
        "menuItemId": "6b21c6f0b22bf64cd8a50386",
        "name": "Koshary Bowl (Medium)",
        "emoji": "🍲",
        "price": 45,
        "qty": 2,
        "lineTotal": 90,
        "priceLabel": "EGP 45"
      }
    ],
    "subtotal": 90
  },
  "meta": {
    "durationMs": 6,
    "timestamp": "2026-12-15T23:06:47.347Z"
  }
}
```

**POST /api/menus/internal/sales** — Orders reports sold quantities (popularity)

```http
POST /api/menus/internal/sales   (x-internal-key)

{ "items": [ { "menuItemId": "6b21a6b5…", "qty": 2 } ] }
```

```json
200 OK
{ "success": true, "data": { "updated": 1 } }
```

## 4. Database schemas

### Database `sufra_restaurants` (restaurants-service)

**Collection `restaurants`**

| Field | Type / notes |
|---|---|
| `slug` | string, unique (URL id, e.g. koshary-corner) |
| `name / tagline` | string |
| `cuisine` | egyptian | grill | pizza | burgers | seafood | desserts | asian | healthy |
| `area / address` | string (delivery zone + street) |
| `location` | { x, y } on the 100x100 city grid shared with Delivery (Member 4) |
| `emoji / color` | display |
| `status` | open | busy | closed |
| `manualStatus` | boolean: true when staff forced the status, false = automatic |
| `basePrepMinutes` | number |
| `activeOrders` | number, kept up to date by the Orders Service |
| `deliveryFee / minOrder` | number (EGP) |
| `rating` | { average, count } copied from the Ratings Service (Member 5) |
| `tags` | string[] |
| `createdAt / updatedAt` | timestamps |

### Database `sufra_menus` (menus-service)

**Collection `menu_items`**

| Field | Type / notes |
|---|---|
| `restaurantSlug` | string, indexed (link to restaurants-service) |
| `name / description` | string |
| `section` | mains | sides | drinks | desserts |
| `price` | number (EGP, whole pounds) |
| `emoji` | string |
| `available` | boolean (sold out = false) |
| `popular` | boolean badge |
| `ordersCount` | number, increased by the Orders Service |
| `createdAt / updatedAt` | timestamps |

## 5. Real-time feature

**Method:** Server-Sent Events (SSE)

**Why this method:** Restaurant status flows in one direction (server to every visitor) and many people look at the same list. SSE is plain HTTP: it passes through the gateway, the browser reconnects by itself (EventSource) and no library is needed. Member 7 also uses SSE, but for a different feature: personal notifications. Here the stream is public and about restaurants.

**Event flow:**

1. A customer places an order; the Orders Service (Member 2) calls POST /api/restaurants/internal/load with delta +1 (or staff change the status by hand on /admin/restaurants).
2. RestaurantsService recalculates status (busy at 4+ active orders unless set manually) and the ETA, and saves them.
3. It publishes the change on an RxJS Subject (StatusStreamService).
4. Every open GET /api/restaurants/live/stream (and the per-restaurant stream) receives a `status` frame; a new connection first gets a `snapshot`; a `ping` comment every 15 s keeps proxies from closing it.
5. In the browser, useRestaurantStream() updates the pills, ETAs and the city map without reloading.

**How to test it:**

- Open http://localhost:3000/restaurants in two windows.
- Log in as staff@sufra.app in a third window, open /admin/restaurants and set Koshary Corner to "busy".
- Both windows change instantly (yellow pill, longer ETA). DevTools > Network shows the `stream` request with type `eventsource`.
- Terminal: `curl -N http://localhost:4000/api/restaurants/live/stream`

## 6. Next.js pages and rendering methods

| Page | Method | Why |
|---|---|---|
| `/` | ISR (30 s) + SSE | Home page: cached HTML for speed, the live map and list are then updated over SSE. |
| `/restaurants` | ISR (30 s) + SSE | The list changes rarely in structure; live status comes over SSE. The cuisine filter runs in the browser so the page stays static. |
| `/restaurants/[slug]` | SSR + SSE | Menu and status must be exact at request time (prices, sold out), then stay live. |
| `/cuisines` | SSG | Cuisine list is fixed content, built once. |
| `/admin/restaurants` | CSR + SSE | Private staff console, interactive, no SEO. |

In the App Router: **SSG** = `export const dynamic = "force-static"` (+ `generateStaticParams` for dynamic routes), **ISR** = `export const revalidate = <seconds>`, **SSR** = `export const dynamic = "force-dynamic"`, **CSR** = a `"use client"` page that fetches in `useEffect`. Every page shows a small tag in the bottom-left corner with its rendering method and owner.

## 7. NestJS building blocks

### restaurants-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/restaurants/restaurants.controller.ts` | REST + two @Sse() endpoints |
| Service | `src/restaurants/restaurants.service.ts, status-stream.service.ts` | Status / ETA rules (busy at 4+ orders, ETA = prep + 3 min per order + 10); SSE hub on an RxJS Subject with a 15 s ping |
| Module | `src/restaurants/restaurants.module.ts, src/app.module.ts` | Registers the Restaurant model, connects to sufra_restaurants |
| Pipes | `src/restaurants/parse-cuisine.pipe.ts, global ValidationPipe` | ParseCuisinePipe validates ?cuisine= case-insensitively |
| Interceptor | `src/restaurants/eta-label.interceptor.ts` | EtaLabelInterceptor adds "25–35 min" labels and isOrderable to every restaurant in any response |
| DTO | `src/restaurants/restaurants.dto.ts` | CreateRestaurantDto (nested PointDto), UpdateRestaurantDto, SetStatusDto, LoadDto, RatingDto |
| Guard | `src/common/guards/*` | JwtAuthGuard + RolesGuard on writes, InternalKeyGuard on internal endpoints |

### menus-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/menus/menus.controller.ts` | MenusController under /api/menus |
| Service | `src/menus/menus.service.ts, menus.seed.ts` | Grouping, search, quotes; 60 seeded dishes |
| Module | `src/menus/menus.module.ts, src/app.module.ts` | MenuItem model, sufra_menus |
| Pipes | `src/menus/parse-section.pipe.ts, common ParseObjectIdPipe` | Validates ?section= and :id |
| Interceptor | `src/menus/price-label.interceptor.ts` | PriceLabelInterceptor walks the response recursively and adds "EGP 65" labels |
| DTO | `src/menus/menus.dto.ts` | CreateMenuItemDto, UpdateMenuItemDto, QuoteDto (nested QuoteLineDto), SalesDto |
| Guard | `src/common/guards/*` | RolesGuard(admin / staff) on writes, InternalKeyGuard on quote + sales |

Shared infrastructure copied into each service under `src/common/`: `bootstrap.ts` (global ValidationPipe, AllExceptionsFilter, LoggingInterceptor, ResponseEnvelopeInterceptor, Swagger), `guards/` (JwtAuthGuard, RolesGuard, InternalKeyGuard), `decorators/` (@Roles, @CurrentUser, @SkipEnvelope), `pipes/parse-object-id.pipe.ts`, `http/internal-http.ts` (service-to-service client), `health/health.controller.ts`.

## 8. Integration with teammates' services

- Called by **Orders (Member 2)**: `POST /api/restaurants/internal/load` (+1/-1 kitchen load) and `GET /api/restaurants/:slug` at checkout (open? minimum order? delivery fee?).
- Called by **Ratings (Member 5)**: `POST /api/restaurants/internal/rating` after every new review, so lists show the latest stars.
- Menus is called by **Orders (Member 2)** for `POST /api/menus/internal/quote` (price authority) and `POST /api/menus/internal/sales`, and by **Carts (Member 2)** to add items with the right price.
- Restaurant locations use the same city grid as **Delivery and Tracking (Member 4)**, so pickups are drawn on the same map.

Service-to-service calls go **directly** between services (not through the gateway) with `callService()` in `src/common/http/internal-http.ts` and the shared `x-internal-key` header, checked by `InternalKeyGuard`. The gateway removes that header from public traffic, so internal endpoints cannot be called from a browser. Base URLs come from environment variables (section 9).

## 9. Deployment

| Component | Platform | Online URL |
|---|---|---|
| restaurants-service | Render (free web service, Node 22) | `https://sufra-restaurants.onrender.com` (replace with your real URL) |
| menus-service | Render (free web service, Node 22) | `https://sufra-menus.onrender.com` (replace with your real URL) |
| API Gateway | Render | `https://sufra-gateway.onrender.com` |
| Frontend | Vercel | `https://<your-project>.vercel.app` |
| Databases | MongoDB Atlas (M0 free cluster) | one database per service |

**Environment variable names** (no secrets):

- `restaurants-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`
- `menus-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`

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

![01-home-isr-sse](screenshots/01-home-isr-sse.png)
*home isr sse*

![02-restaurants-isr-sse](screenshots/02-restaurants-isr-sse.png)
*restaurants isr sse*

![03-restaurant-ssr-sse](screenshots/03-restaurant-ssr-sse.png)
*restaurant ssr sse*

![04-cuisines-ssg](screenshots/04-cuisines-ssg.png)
*cuisines ssg*

![05-admin-restaurants-csr](screenshots/05-admin-restaurants-csr.png)
*admin restaurants csr*
