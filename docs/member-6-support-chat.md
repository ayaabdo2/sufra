# Member 6 — Support Tickets & Live Chat

> CS425 Team Project — **Sufra** (سُفرة), a service-oriented food delivery platform for Cairo  
> **Student:** `<name>`  **ID:** `<student id>`  
> **Services:** `support-service`, `chat-service`  **Real-time feature:** WebSockets (socket.io), two-way support chat

## 1. Overview of my microservices

### support-service  (port 4601, database `sufra_support`)

Help centre and support tickets: categories, automatic priority (late, missing item and payment problems are high), answer deadlines (SLA: 5 / 15 / 60 minutes), agent queue, assignment, **refunds to the wallet** and resolution.

### chat-service  (port 4602, database `sufra_chat`)

The live chat inside every ticket, over **WebSockets**: messages, "typing…", read receipts and who is online. Also posts system lines (agent joined, refund, resolved) and a first bot reply.

Both services are independent NestJS applications with their **own MongoDB database**, their own `package.json`, build and deployment. The frontend reaches them only through the API Gateway.

## 2. Architecture diagram

![Architecture](diagrams/member-6.png)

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
  SUPPORT[support-service<br/>Member 6]:::mine
  CHAT[chat-service<br/>Member 6]:::mine
  FE -->|HTTPS + WebSocket| GW
  GW --> SUPPORT
  GW -->|REST + /ws/support| CHAT
  SUPPORT --> SDB[(sufra_support)]
  CHAT --> CDB[(sufra_chat)]
  SUPPORT -->|rooms, system lines| CHAT
  CHAT -->|ticket access, first reply| SUPPORT
  SUPPORT -->|order details| ORDERS[orders-service<br/>Member 2]:::mate
  SUPPORT -->|refund| WALLET[wallet-service<br/>Member 3]:::mate
  SUPPORT -->|ticket updates| NOTIF[notifications-service<br/>Member 7]:::mate
```

Red = my services, green = teammates' services I integrate with, white = shared components (frontend, gateway, auth). Every service owns its database.

## 3. API endpoints

Every response uses one envelope: `{ "success": true, "service": "<name>", "data": …, "meta": { "durationMs", "timestamp" } }`; errors: `{ "success": false, "error": { "statusCode", "message", "path" } }`. Public paths go through the gateway (`http://localhost:4000` locally). Interactive Swagger docs: `http://localhost:<port>/docs`.

### support-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/support/faq` | Help centre answers (SSG) | Public |
| GET | `/api/support/stats` | Open tickets, response times (ISR) | Public |
| POST | `/api/support/tickets` | Open a ticket (TidyTicketPipe), opens the chat room | Customer JWT |
| GET | `/api/support/tickets/me` | My tickets | Customer JWT |
| GET | `/api/support/queue?status=open` | Agent queue: priority, then deadline (SlaInterceptor) | Staff/Admin JWT |
| GET | `/api/support/tickets/<newTicketId>` | One ticket (TicketAccessGuard) | Customer JWT |
| POST | `/api/support/tickets/<newTicketId>/assign` | Agent takes the ticket | Staff/Admin JWT |
| POST | `/api/support/tickets/<newTicketId>/refund` | Refund to the customer wallet | Staff/Admin JWT |
| POST | `/api/support/tickets/<newTicketId>/resolve` | Close the ticket | Staff/Admin JWT |
| GET | `/api/support/internal/tickets/<newTicketId>` | Ticket for the Chat Service | Internal key |
| POST | `/api/support/internal/tickets/:id/first-response` | Chat reports the first agent reply (SLA) | Internal key |

#### Request / response examples (captured from the running system)

**GET /api/support/faq** — Help centre answers (SSG)

```http
GET /api/support/faq
```

```json
200
{
  "success": true,
  "service": "support-service",
  "data": [
    {
      "q": "My order is late — what can I do?",
      "a": "Open the live tracker to see where your courier is. If it is more than 15 min…"
    },
    {
      "q": "Something is missing from my order",
      "a": "Open a \"Missing item\" ticket from the order page. Agents can refund the item …"
    },
    "… (3 more)"
  ],
  "meta": {
    "durationMs": 0,
    "timestamp": "2026-12-15T23:06:52.067Z"
  }
}
```

**GET /api/support/stats** — Open tickets, response times (ISR)

```http
GET /api/support/stats
```

```json
200
{
  "success": true,
  "service": "support-service",
  "data": {
    "open": 1,
    "inProgress": 1,
    "resolvedToday": 1,
    "averageFirstResponseMinutes": 0.5,
    "averageResolutionMinutes": 0,
    "withinSla": 100,
    "byCategory": [
      {
        "category": "late",
        "label": "Late delivery",
        "count": 0
      },
      {
        "category": "missing_item",
        "label": "Missing item",
        "count": 2
      },
      "… (4 more)"
    ],
    "generatedAt": "2026-12-15T23:06:52.075Z"
  },
  "meta": {
    "durationMs": 5,
    "timestamp": "2026-12-15T23:06:52.075Z"
  }
}
```

**POST /api/support/tickets** — Open a ticket (TidyTicketPipe), opens the chat room

```http
POST /api/support/tickets
Authorization: Bearer <jwt>

{
  "orderId": "6b21c78d293a8dfa84add722",
  "category": "missing_item",
  "subject": "  the tahini   was missing ",
  "message": "Everything else arrived, but no tahini."
}
```

```json
201
{
  "success": true,
  "service": "support-service",
  "data": {
    "id": "6b21c80c7399674ecded0b60",
    "code": "SUP-3069",
    "userId": "6b21c6f1dcb79a50e3776b74",
    "userName": "Demo Customer",
    "orderId": "6b21c78d293a8dfa84add722",
    "orderCode": "KVNV",
    "restaurantName": "Hawawshi House",
    "category": "missing_item",
    "categoryLabel": "Missing item",
    "subject": "The tahini was missing",
    "status": "open",
    "priority": "high",
    "assignee": null,
    "refundAmount": 0,
    "slaDueAt": "2026-12-15T23:11:52.088Z",
    "firstResponseAt": null,
    "…": "4 more fields"
  },
  "meta": {
    "durationMs": 20,
    "timestamp": "2026-12-15T23:06:52.098Z"
  }
}
```

**GET /api/support/tickets/me** — My tickets

```http
GET /api/support/tickets/me
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "support-service",
  "data": [
    {
      "id": "6b21c80c7399674ecded0b60",
      "code": "SUP-3069",
      "userId": "6b21c6f1dcb79a50e3776b74",
      "userName": "Demo Customer",
      "orderId": "6b21c78d293a8dfa84add722",
      "orderCode": "KVNV",
      "restaurantName": "Hawawshi House",
      "category": "missing_item",
      "categoryLabel": "Missing item",
      "subject": "The tahini was missing",
      "status": "open",
      "priority": "high",
      "assignee": null,
      "refundAmount": 0,
      "slaDueAt": "2026-12-15T23:11:52.088Z",
      "firstResponseAt": null,
      "…": "4 more fields"
    },
    {
      "id": "6b21c7127399674ecded0b3a",
      "code": "SUP-5681",
      "userId": "6b21c6f1dcb79a50e3776b74",
      "userName": "Demo Customer",
      "orderId": "6b21c711293a8dfa84add6c5",
      "orderCode": "QPCU",
      "restaurantName": "Koshary Corner",
      "category": "missing_item",
      "categoryLabel": "Missing item",
      "subject": "The lemon mint was missing",
      "status": "resolved",
      "priority": "high",
      "assignee": {
        "id": "6b21c6f0dcb79a50e3776b6e",
        "name": "Restaurant & Support Staff"
      },
      "refundAmount": 25,
      "slaDueAt": "2026-12-15T23:07:42.141Z",
  …
```

**GET /api/support/queue** — Agent queue: priority, then deadline (SlaInterceptor)

```http
GET /api/support/queue?status=open
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "support-service",
  "data": [
    {
      "id": "6b21c7e77399674ecded0b55",
      "code": "SUP-9455",
      "userId": "6b21c7c6dcb79a50e3776baf",
      "userName": "E2E Tester",
      "orderId": "6b21c7c8293a8dfa84add740",
      "orderCode": "97XA",
      "restaurantName": "Green Bowl",
      "category": "missing_item",
      "categoryLabel": "Missing item",
      "subject": "The hummus was missing",
      "status": "open",
      "priority": "high",
      "assignee": null,
      "refundAmount": 35,
      "slaDueAt": "2026-12-15T23:11:15.120Z",
      "firstResponseAt": "2026-12-15T23:06:15.321Z",
      "…": "4 more fields"
    },
    {
      "id": "6b21c80c7399674ecded0b60",
      "code": "SUP-3069",
      "userId": "6b21c6f1dcb79a50e3776b74",
      "userName": "Demo Customer",
      "orderId": "6b21c78d293a8dfa84add722",
      "orderCode": "KVNV",
      "restaurantName": "Hawawshi House",
      "category": "missing_item",
      "categoryLabel": "Missing item",
      "subject": "The tahini was missing",
      "status": "open",
      "priority": "high",
      "assignee": null,
      "refundAmount": 0,
      "slaDueAt": "2026-12-15T23:11:52.088Z",
      "firstResponseAt": null,
      "…": "4 more fields"
    }
  …
```

**GET /api/support/tickets/<newTicketId>** — One ticket (TicketAccessGuard)

```http
GET /api/support/tickets/6b21c80c7399674ecded0b60
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "support-service",
  "data": {
    "id": "6b21c80c7399674ecded0b60",
    "code": "SUP-3069",
    "userId": "6b21c6f1dcb79a50e3776b74",
    "userName": "Demo Customer",
    "orderId": "6b21c78d293a8dfa84add722",
    "orderCode": "KVNV",
    "restaurantName": "Hawawshi House",
    "category": "missing_item",
    "categoryLabel": "Missing item",
    "subject": "The tahini was missing",
    "status": "open",
    "priority": "high",
    "assignee": null,
    "refundAmount": 0,
    "slaDueAt": "2026-12-15T23:11:52.088Z",
    "firstResponseAt": null,
    "…": "4 more fields"
  },
  "meta": {
    "durationMs": 0,
    "timestamp": "2026-12-15T23:06:52.115Z"
  }
}
```

**POST /api/support/tickets/<newTicketId>/assign** — Agent takes the ticket

```http
POST /api/support/tickets/6b21c80c7399674ecded0b60/assign
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "support-service",
  "data": {
    "id": "6b21c80c7399674ecded0b60",
    "code": "SUP-3069",
    "userId": "6b21c6f1dcb79a50e3776b74",
    "userName": "Demo Customer",
    "orderId": "6b21c78d293a8dfa84add722",
    "orderCode": "KVNV",
    "restaurantName": "Hawawshi House",
    "category": "missing_item",
    "categoryLabel": "Missing item",
    "subject": "The tahini was missing",
    "status": "in_progress",
    "priority": "high",
    "assignee": {
      "id": "6b21c6f0dcb79a50e3776b6e",
      "name": "Restaurant & Support Staff"
    },
    "refundAmount": 0,
    "slaDueAt": "2026-12-15T23:11:52.088Z",
    "firstResponseAt": null,
    "…": "4 more fields"
  },
  "meta": {
    "durationMs": 3,
    "timestamp": "2026-12-15T23:06:52.122Z"
  }
}
```

**POST /api/support/tickets/<newTicketId>/refund** — Refund to the customer wallet

```http
POST /api/support/tickets/6b21c80c7399674ecded0b60/refund
Authorization: Bearer <jwt>

{
  "amount": 15,
  "reason": "Missing tahini"
}
```

```json
200
{
  "success": true,
  "service": "support-service",
  "data": {
    "id": "6b21c80c7399674ecded0b60",
    "code": "SUP-3069",
    "userId": "6b21c6f1dcb79a50e3776b74",
    "userName": "Demo Customer",
    "orderId": "6b21c78d293a8dfa84add722",
    "orderCode": "KVNV",
    "restaurantName": "Hawawshi House",
    "category": "missing_item",
    "categoryLabel": "Missing item",
    "subject": "The tahini was missing",
    "status": "in_progress",
    "priority": "high",
    "assignee": {
      "id": "6b21c6f0dcb79a50e3776b6e",
      "name": "Restaurant & Support Staff"
    },
    "refundAmount": 15,
    "slaDueAt": "2026-12-15T23:11:52.088Z",
    "firstResponseAt": "2026-12-15T23:06:52.144Z",
    "…": "4 more fields"
  },
  "meta": {
    "durationMs": 16,
    "timestamp": "2026-12-15T23:06:52.146Z"
  }
}
```

**POST /api/support/tickets/<newTicketId>/resolve** — Close the ticket

```http
POST /api/support/tickets/6b21c80c7399674ecded0b60/resolve
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "support-service",
  "data": {
    "id": "6b21c80c7399674ecded0b60",
    "code": "SUP-3069",
    "userId": "6b21c6f1dcb79a50e3776b74",
    "userName": "Demo Customer",
    "orderId": "6b21c78d293a8dfa84add722",
    "orderCode": "KVNV",
    "restaurantName": "Hawawshi House",
    "category": "missing_item",
    "categoryLabel": "Missing item",
    "subject": "The tahini was missing",
    "status": "resolved",
    "priority": "high",
    "assignee": {
      "id": "6b21c6f0dcb79a50e3776b6e",
      "name": "Restaurant & Support Staff"
    },
    "refundAmount": 15,
    "slaDueAt": "2026-12-15T23:11:52.088Z",
    "firstResponseAt": "2026-12-15T23:06:52.144Z",
    "…": "4 more fields"
  },
  "meta": {
    "durationMs": 5,
    "timestamp": "2026-12-15T23:06:52.157Z"
  }
}
```

**GET /api/support/internal/tickets/<newTicketId>** — Ticket for the Chat Service

```http
GET /api/support/internal/tickets/6b21c80c7399674ecded0b60
x-internal-key: <INTERNAL_API_KEY>   (service-to-service, blocked at the gateway)
```

```json
200
{
  "success": true,
  "service": "support-service",
  "data": {
    "id": "6b21c80c7399674ecded0b60",
    "code": "SUP-3069",
    "userId": "6b21c6f1dcb79a50e3776b74",
    "userName": "Demo Customer",
    "orderId": "6b21c78d293a8dfa84add722",
    "orderCode": "KVNV",
    "restaurantName": "Hawawshi House",
    "category": "missing_item",
    "categoryLabel": "Missing item",
    "subject": "The tahini was missing",
    "status": "resolved",
    "priority": "high",
    "assignee": {
      "id": "6b21c6f0dcb79a50e3776b6e",
      "name": "Restaurant & Support Staff"
    },
    "refundAmount": 15,
    "slaDueAt": "2026-12-15T23:11:52.088Z",
    "firstResponseAt": "2026-12-15T23:06:52.144Z",
    "…": "4 more fields"
  },
  "meta": {
    "durationMs": 5,
    "timestamp": "2026-12-15T23:06:52.167Z"
  }
}
```

**POST /api/support/internal/tickets/:id/first-response** — Chat reports the first agent reply (SLA)

```http
POST /api/support/internal/tickets/6b21a70e…/first-response   (x-internal-key, called by Chat)
```

```json
200 OK
{ "success": true, "data": { "id": "6b21a70e…", "status": "in_progress", "firstResponseAt": "2026-12-16T00:46:06.363Z", "slaBreached": false, … } }
```

### chat-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/chat/tickets/<newTicketId>/messages` | Chat history | Customer JWT |
| POST | `/api/chat/internal/rooms` | Create the room with the first message + bot reply (called by Support) | Internal key |
| POST | `/api/chat/internal/system` | System line in a room (called by Support) | Internal key |
| WS | `/ws/support` | socket.io: join_ticket, send, typing, seen -> message, typing, seen, presence | JWT in the handshake |

#### Request / response examples (captured from the running system)

**GET /api/chat/tickets/<newTicketId>/messages** — Chat history

```http
GET /api/chat/tickets/6b21c80c7399674ecded0b60/messages
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "chat-service",
  "data": [
    {
      "id": "6b21c80c07aec64bf6df4e8e",
      "ticketId": "6b21c80c7399674ecded0b60",
      "senderId": "6b21c6f1dcb79a50e3776b74",
      "senderName": "Demo Customer",
      "senderRole": "customer",
      "text": "Everything else arrived, but no tahini.",
      "seenBy": [
        "6b21c6f1dcb79a50e3776b74"
      ],
      "createdAt": "2026-12-15T23:06:52.094Z"
    },
    {
      "id": "6b21c80c07aec64bf6df4e90",
      "ticketId": "6b21c80c7399674ecded0b60",
      "senderId": null,
      "senderName": "Sufra Assistant",
      "senderRole": "bot",
      "text": "Hi Demo! We got your ticket SUP-3069 (Missing item, high priority). An agent …",
      "seenBy": [],
      "createdAt": "2026-12-15T23:06:52.096Z"
    },
    "… (3 more)"
  ],
  "meta": {
    "durationMs": 11,
    "timestamp": "2026-12-15T23:06:52.180Z"
  }
}
```

**POST /api/chat/internal/rooms** — Create the room with the first message + bot reply (called by Support)

```http
POST /api/chat/internal/rooms   (x-internal-key, called by Support)

{ "ticketId": "6b21a70e…", "code": "SUP-9259", "userId": "6b21a6b5…", "userName": "Demo Customer",
  "message": "Everything arrived except the drink.", "priority": "high", "category": "Missing item", "slaMinutes": 5 }
```

```json
200 OK
{ "success": true, "data": { "ticketId": "6b21a70e…", "messages": 2 } }   (customer message + "Sufra Assistant" bot reply)
```

**POST /api/chat/internal/system** — System line in a room (called by Support)

```http
POST /api/chat/internal/system   (x-internal-key)

{ "ticketId": "6b21a70e…", "text": "💸 Restaurant & Support Staff refunded EGP 25 to your wallet (Missing lemon mint)." }
```

```json
200 OK
{ "success": true, "data": { "id": "6b21a70e…", "senderRole": "system", "senderName": "Sufra", "text": "💸 …", "createdAt": "…" } }

…and every socket in room ticket:<id> receives the `message` event.
```

**WS /ws/support** — socket.io: join_ticket, send, typing, seen -> message, typing, seen, presence

```http
io(GATEWAY, { path: "/ws/support", auth: { token: "<jwt>" } })

socket.emit("join_ticket", { ticketId }, ack)        // ack: { ok, ticket, history: [ … ], role: "customer" | "agent" }
socket.emit("send", { ticketId, text: "Hi! I can see it." }, ack)   // ack: { ok, id }
socket.emit("typing", { ticketId })
socket.emit("seen", { ticketId })
```

```
socket.on("message",  { id, ticketId, senderName: "Restaurant & Support Staff", senderRole: "agent", text, seenBy: [], createdAt })
socket.on("typing",   { name: "Demo Customer", role: "customer" })
socket.on("seen",     { by: "Demo Customer", role: "customer", at })
socket.on("presence", { customerOnline: true, agentOnline: true })
socket.on("exception", { status: "error", message: "Slow down: at most 6 messages every 10 seconds" })
```

## 4. Database schemas

### Database `sufra_support` (support-service)

**Collection `tickets`**

| Field | Type / notes |
|---|---|
| `code` | string, SUP-#### |
| `userId / userName` | customer |
| `orderId / orderCode / restaurantName / orderTotal` | copied from Orders or null |
| `category` | late | missing_item | wrong_item | quality | payment | other |
| `subject` | string |
| `status` | open | in_progress | resolved |
| `priority` | low | normal | high |
| `assignee` | { id, name } or null |
| `refundAmount` | number (EGP) |
| `slaDueAt` | date by which the first reply is due |
| `firstResponseAt / resolvedAt` | dates or null |

### Database `sufra_chat` (chat-service)

**Collection `messages`**

| Field | Type / notes |
|---|---|
| `ticketId` | string, indexed |
| `senderId` | string or null (bot / system) |
| `senderName` | string |
| `senderRole` | customer | agent | bot | system |
| `text` | string (sanitised) |
| `seenBy` | string[] of user ids |
| `createdAt` | timestamp |

## 5. Real-time feature

**Method:** WebSockets (socket.io) through the gateway at path /ws/support

**Why this method:** A chat is two-way: both sides send at any time, and "typing…" and "seen" are tiny events that only make sense with a persistent connection. That is exactly what WebSockets are for. Member 4 uses WebSockets for one-way position streaming; this feature is a different use: two-way conversation with presence.

**Event flow:**

1. A customer opens a ticket; Support creates it and calls Chat `internal/rooms`, which stores the first message and a bot reply.
2. The ticket page connects with io(GATEWAY, { path: "/ws/support", auth: { token } }) and emits `join_ticket`; Chat asks Support whether this user may see the ticket (customer or agent) and joins room ticket:<id>.
3. `send` runs WsTicketMemberGuard -> WsRateLimitInterceptor -> SanitizeMessagePipe, stores the message and emits `message` to the room. The first agent reply is reported to Support for the SLA.
4. `typing` and `seen` are relayed to the other side; `presence` tells whether customer and agent are online.
5. Assign / refund / resolve in Support post system lines through `internal/system`; the customer page reloads the ticket header when one arrives.

**How to test it:**

- As customer@sufra.app open /support/tickets and open a ticket.
- As staff@sufra.app open /agent, take the ticket and write; the customer sees the message, "typing…" and "seen" instantly.
- Refund EGP 20: a system line appears in both windows and the customer wallet is credited.

## 6. Next.js pages and rendering methods

| Page | Method | Why |
|---|---|---|
| `/support` | SSG | Fixed help centre. |
| `/support/status` | ISR (30 s) | Load numbers can be 30 s old. |
| `/support/tickets` | CSR | Private list and form (?order= pre-fills the order). |
| `/support/tickets/[id]` | SSR + WebSockets | Ticket header rendered with the cookie, chat over sockets. |
| `/agent` | CSR + WebSockets | Agent desk. |

In the App Router: **SSG** = `export const dynamic = "force-static"` (+ `generateStaticParams` for dynamic routes), **ISR** = `export const revalidate = <seconds>`, **SSR** = `export const dynamic = "force-dynamic"`, **CSR** = a `"use client"` page that fetches in `useEffect`. Every page shows a small tag in the bottom-left corner with its rendering method and owner.

## 7. NestJS building blocks

### support-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/support/support.controller.ts` | SupportController under /api/support |
| Service | `src/support/support.service.ts` | Priority and SLA rules, refunds, stats |
| Module | `src/support/support.module.ts` | Ticket model |
| Pipes | `src/support/subject.pipe.ts` | TidyTicketPipe |
| Interceptor | `src/support/sla.interceptor.ts` | SlaInterceptor adds slaMinutesLeft and slaBreached |
| DTO | `src/support/support.dto.ts` | CreateTicketDto, RefundDto |
| Guard | `src/support/ticket-access.guard.ts` | Customer who opened it, or staff/admin |

### chat-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/chat/chat.controller.ts` | History + internal endpoints |
| Service | `src/chat/chat.service.ts` | Store messages, read receipts |
| Module | `src/chat/chat.module.ts` | Message model + ChatGateway |
| Pipes | `src/chat/sanitize.pipe.ts` | SanitizeMessagePipe strips HTML |
| Interceptor | `src/chat/ws-rate-limit.interceptor.ts` | Max 6 messages per 10 s per socket |
| DTO | `src/chat/chat.dto.ts` | JoinTicketDto, SendMessageDto, CreateRoomDto, SystemMessageDto |
| Guard | `src/chat/ws-auth.guard.ts` | WsTicketMemberGuard: the socket must have joined this ticket |
| WebSocket gateway | `src/chat/chat.gateway.ts` | @WebSocketGateway({ path: "/ws/support" }), one room per ticket |

Shared infrastructure copied into each service under `src/common/`: `bootstrap.ts` (global ValidationPipe, AllExceptionsFilter, LoggingInterceptor, ResponseEnvelopeInterceptor, Swagger), `guards/` (JwtAuthGuard, RolesGuard, InternalKeyGuard), `decorators/` (@Roles, @CurrentUser, @SkipEnvelope), `pipes/parse-object-id.pipe.ts`, `http/internal-http.ts` (service-to-service client), `health/health.controller.ts`.

## 8. Integration with teammates' services

- Support calls **Orders (Member 2)** `GET /api/orders/internal/:id` to copy the order onto the ticket and check that it is the customer's.
- Refunds go to **Wallet (Member 3)** `POST /api/wallets/internal/refund` with a unique reference (no double refund).
- Every ticket event notifies the customer through **Notifications (Member 7)**.
- Support and Chat call each other (rooms, system lines, ticket access, first response).

Service-to-service calls go **directly** between services (not through the gateway) with `callService()` in `src/common/http/internal-http.ts` and the shared `x-internal-key` header, checked by `InternalKeyGuard`. The gateway removes that header from public traffic, so internal endpoints cannot be called from a browser. Base URLs come from environment variables (section 9).

## 9. Deployment

| Component | Platform | Online URL |
|---|---|---|
| support-service | Render (free web service, Node 22) | `https://sufra-support.onrender.com` (replace with your real URL) |
| chat-service | Render (free web service, Node 22) | `https://sufra-chat.onrender.com` (replace with your real URL) |
| API Gateway | Render | `https://sufra-gateway.onrender.com` |
| Frontend | Vercel | `https://<your-project>.vercel.app` |
| Databases | MongoDB Atlas (M0 free cluster) | one database per service |

**Environment variable names** (no secrets):

- `support-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`, `ORDERS_SERVICE_URL`, `CHAT_SERVICE_URL`, `WALLET_SERVICE_URL`, `NOTIFICATIONS_SERVICE_URL`
- `chat-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`, `SUPPORT_SERVICE_URL`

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

![25-help-centre-ssg](screenshots/25-help-centre-ssg.png)
*help centre ssg*

![26-support-status-isr](screenshots/26-support-status-isr.png)
*support status isr*

![27-my-tickets-csr](screenshots/27-my-tickets-csr.png)
*my tickets csr*

![28-ticket-chat-ssr-websockets](screenshots/28-ticket-chat-ssr-websockets.png)
*ticket chat ssr websockets*

![29-agent-desk-websockets](screenshots/29-agent-desk-websockets.png)
*agent desk websockets*
