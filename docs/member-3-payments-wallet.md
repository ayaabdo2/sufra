# Member 3 — Payments & Wallet

> CS425 Team Project — **Sufra** (سُفرة), a service-oriented food delivery platform for Cairo  
> **Student:** `<name>`  **ID:** `<student id>`  
> **Services:** `payments-service`, `wallet-service`  **Real-time feature:** Webhooks (HMAC-signed)

## 1. Overview of my microservices

### payments-service  (port 4301, database `sufra_payments`)

Card payments through a simulated third-party provider ("MockPay", with a hosted checkout page). The provider confirms each charge with a **signed webhook**; Payments verifies it, records it once, and forwards a second signed webhook to the service that owns the purchase (Orders or Wallet), with retries and a delivery log.

### wallet-service  (port 4302, database `sufra_wallet`)

Each customer's Sufra wallet: balance, history, card top-ups (completed by a webhook from Payments), atomic debits for orders and refunds from support. New customers get EGP 300.

Both services are independent NestJS applications with their **own MongoDB database**, their own `package.json`, build and deployment. The frontend reaches them only through the API Gateway.

## 2. Architecture diagram

![Architecture](diagrams/member-3.png)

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
  PAYMENTS[payments-service<br/>Member 3]:::mine
  WALLET[wallet-service<br/>Member 3]:::mine
  FE -->|HTTPS| GW
  GW --> PAYMENTS
  GW --> WALLET
  PAYMENTS --> PDB[(sufra_payments)]
  WALLET --> WDB[(sufra_wallet)]
  MOCK[MockPay provider<br/>simulated]:::ext -.->|signed webhook| PAYMENTS
  WALLET -->|top-up intent| PAYMENTS
  PAYMENTS -.->|signed webhook + retries| WALLET
  ORDERS[orders-service<br/>Member 2]:::mate -->|card intent| PAYMENTS
  PAYMENTS -.->|signed webhook + retries| ORDERS
  ORDERS -->|debit / refund| WALLET
  SUPPORT[support-service<br/>Member 6]:::mate -->|refund| WALLET
```

Red = my services, green = teammates' services I integrate with, white = shared components (frontend, gateway, auth). Every service owns its database.

## 3. API endpoints

Every response uses one envelope: `{ "success": true, "service": "<name>", "data": …, "meta": { "durationMs", "timestamp" } }`; errors: `{ "success": false, "error": { "statusCode", "message", "path" } }`. Public paths go through the gateway (`http://localhost:4000` locally). Interactive Swagger docs: `http://localhost:<port>/docs`.

### payments-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/payments/methods` | Payment methods (SSG page) | Public |
| GET | `/api/payments/stats/public` | Totals (ISR page) | Public |
| POST | `/api/payments/internal/intents` | Create a payment intent (called by Orders and Wallet) | Internal key |
| GET | `/api/payments/mockpay/checkout/<newPaymentId>` | Hosted checkout page of the provider | Public |
| POST | `/api/payments/mockpay/<newPaymentId>/pay` | The customer pays on MockPay (LuhnCardPipe) | Public |
| POST | `/api/payments/webhooks/mockpay` | INCOMING signed webhook from the provider | Signed webhook |
| GET | `/api/payments/me` | My payments | Customer JWT |
| GET | `/api/payments/<newPaymentId>` | Receipt with its webhook timeline | Customer JWT |
| GET | `/api/payments/admin/deliveries` | Webhook inspector: every delivery in both directions | Admin JWT |
| POST | `/api/payments/<newPaymentId>/redeliver` | Send the outgoing webhook again (receiver deduplicates) | Admin JWT |

#### Request / response examples (captured from the running system)

**GET /api/payments/methods** — Payment methods (SSG page)

```http
GET /api/payments/methods
```

```json
200
{
  "success": true,
  "service": "payments-service",
  "data": [
    {
      "id": "card",
      "name": "Debit / credit card",
      "provider": "MockPay",
      "fee": "0%",
      "settlement": "Instant (webhook)",
      "icon": "💳"
    },
    {
      "id": "wallet",
      "name": "Sufra Wallet",
      "provider": "Wallet Service",
      "fee": "0%",
      "settlement": "Instant (atomic debit)",
      "icon": "👛"
    },
    "… (2 more)"
  ],
  "meta": {
    "durationMs": 0,
    "timestamp": "2026-12-15T23:06:49.139Z"
  }
}
```

**GET /api/payments/stats/public** — Totals (ISR page)

```http
GET /api/payments/stats/public
```

```json
200
{
  "success": true,
  "service": "payments-service",
  "data": {
    "totalPayments": 11,
    "failedPayments": 0,
    "byPurpose": [
      {
        "purpose": "wallet_topup",
        "count": 10,
        "volume": 19000
      },
      {
        "purpose": "order",
        "count": 1,
        "volume": 87
      }
    ],
    "volume": 19087,
    "webhookSuccessRate": 100,
    "generatedAt": "2026-12-15T23:06:49.157Z"
  },
  "meta": {
    "durationMs": 16,
    "timestamp": "2026-12-15T23:06:49.157Z"
  }
}
```

**POST /api/payments/internal/intents** — Create a payment intent (called by Orders and Wallet)

```http
POST /api/payments/internal/intents
x-internal-key: <INTERNAL_API_KEY>   (service-to-service, blocked at the gateway)

{
  "userId": "6b21c6f1dcb79a50e3776b74",
  "amount": 150,
  "purpose": "wallet_topup",
  "description": "Docs demo top-up",
  "referenceIds": [
    "6b21c6f1dcb79a50e3776b74"
  ],
  "notifyUrl": "http://127.0.0.1:4302/api/wallets/webhooks/payment"
}
```

```json
201
{
  "success": true,
  "service": "payments-service",
  "data": {
    "paymentId": "6b21c80957bf2fba6bb567f6",
    "reference": "SF-PAY-EFF5256A",
    "status": "pending",
    "checkoutUrl": "http://localhost:4000/api/payments/mockpay/checkout/6b21c80957bf2fba6bb567f6"
  },
  "meta": {
    "durationMs": 3,
    "timestamp": "2026-12-15T23:06:49.162Z"
  }
}
```

**GET /api/payments/mockpay/checkout/<newPaymentId>** — Hosted checkout page of the provider

```http
GET /api/payments/mockpay/checkout/6b21c80957bf2fba6bb567f6
```

```json
200 OK  (Content-Type: text/html; charset=utf-8)
A full HTML page: the MockPay hosted checkout with "Pay" and "Simulate a declined card" buttons.
```

**POST /api/payments/mockpay/<newPaymentId>/pay** — The customer pays on MockPay (LuhnCardPipe)

```http
POST /api/payments/mockpay/6b21c80957bf2fba6bb567f6/pay

{
  "cardNumber": "4242 4242 4242 4242",
  "outcome": "success"
}
```

```json
202
{
  "success": true,
  "service": "payments-service",
  "data": {
    "accepted": true,
    "outcome": "success",
    "message": "Provider will confirm via webhook"
  },
  "meta": {
    "durationMs": 2,
    "timestamp": "2026-12-15T23:06:49.170Z"
  }
}
```

**POST /api/payments/webhooks/mockpay** — INCOMING signed webhook from the provider

```http
POST /api/payments/webhooks/mockpay
content-type: application/json
x-mockpay-signature: t=1797367728,v1=51ab…(HMAC-SHA256 with MOCKPAY_SECRET)

{
  "id": "evt_mp_2b9e…",
  "type": "charge.succeeded",
  "data": { "paymentId": "6b21a7b0…", "providerTxnId": "mp_txn_6ac0afc2a764", "amount": 245, "cardLast4": "4242" }
}
```

```json
200 OK
{ "success": true, "service": "payments-service", "data": { "received": true, "status": "succeeded", "forwardedEvent": "evt_02f3842e…" } }

Same provider event again -> { "received": true, "duplicate": true }
Bad signature -> 401 { "error": { "message": "Invalid provider signature" } }
```

**GET /api/payments/me** — My payments

```http
GET /api/payments/me
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "payments-service",
  "data": [
    {
      "id": "6b21c80957bf2fba6bb567f6",
      "reference": "SF-PAY-EFF5256A",
      "userId": "6b21c6f1dcb79a50e3776b74",
      "amount": 150,
      "currency": "EGP",
      "purpose": "wallet_topup",
      "description": "Docs demo top-up",
      "referenceIds": [
        "6b21c6f1dcb79a50e3776b74"
      ],
      "status": "pending",
      "provider": "mockpay",
      "providerTxnId": null,
      "cardLast4": null,
      "settledAt": null,
      "createdAt": "2026-12-15T23:06:49.160Z"
    },
    {
      "id": "6b21c70757bf2fba6bb5677a",
      "reference": "SF-PAY-52153D1D",
      "userId": "6b21c6f1dcb79a50e3776b74",
      "amount": 2000,
      "currency": "EGP",
      "purpose": "wallet_topup",
      "description": "Wallet top-up EGP 2000",
      "referenceIds": [
        "6b21c6f1dcb79a50e3776b74"
      ],
      "status": "succeeded",
      "provider": "mockpay",
      "providerTxnId": "mp_txn_abd25edfcd2e",
      "cardLast4": "4242",
      "settledAt": "2026-12-15T23:02:32.061Z",
      "createdAt": "2026-12-15T23:02:31.050Z"
    }
  ],
  "meta": {
  …
```

**GET /api/payments/<newPaymentId>** — Receipt with its webhook timeline

```http
GET /api/payments/6b21c80957bf2fba6bb567f6
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "payments-service",
  "data": {
    "id": "6b21c80957bf2fba6bb567f6",
    "reference": "SF-PAY-EFF5256A",
    "userId": "6b21c6f1dcb79a50e3776b74",
    "amount": 150,
    "currency": "EGP",
    "purpose": "wallet_topup",
    "description": "Docs demo top-up",
    "referenceIds": [
      "6b21c6f1dcb79a50e3776b74"
    ],
    "status": "pending",
    "provider": "mockpay",
    "providerTxnId": null,
    "cardLast4": null,
    "settledAt": null,
    "createdAt": "2026-12-15T23:06:49.160Z",
    "webhooks": []
  },
  "meta": {
    "durationMs": 8,
    "timestamp": "2026-12-15T23:06:49.185Z"
  }
}
```

**GET /api/payments/admin/deliveries** — Webhook inspector: every delivery in both directions

```http
GET /api/payments/admin/deliveries
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "payments-service",
  "data": [
    {
      "id": "6b21c7cb57bf2fba6bb567ef",
      "paymentId": "6b21c7ca57bf2fba6bb567df",
      "direction": "outgoing",
      "eventId": "evt_b087ddac-3807-4871-a8b1-9962416f79fa",
      "eventType": "payment.succeeded",
      "url": "http://127.0.0.1:4202/api/orders/webhooks/payment",
      "attempt": 1,
      "responseStatus": 200,
      "success": true,
      "durationMs": 13,
      "error": null,
      "signature": "t=1797375947,v1=4a4dad265c…",
      "at": "2026-12-15T23:05:47.894Z"
    },
    {
      "id": "6b21c7cb57bf2fba6bb567e9",
      "paymentId": "6b21c7ca57bf2fba6bb567df",
      "direction": "outgoing",
      "eventId": "evt_b087ddac-3807-4871-a8b1-9962416f79fa",
      "eventType": "payment.succeeded",
      "url": "http://127.0.0.1:4202/api/orders/webhooks/payment",
      "attempt": 1,
      "responseStatus": 200,
      "success": true,
      "durationMs": 31,
      "error": null,
      "signature": "t=1797375947,v1=ec010fac7c…",
      "at": "2026-12-15T23:05:47.780Z"
    },
    "… (21 more)"
  ],
  "meta": {
    "durationMs": 8,
    "timestamp": "2026-12-15T23:06:49.195Z"
  }
}
```

**POST /api/payments/<newPaymentId>/redeliver** — Send the outgoing webhook again (receiver deduplicates)

```http
POST /api/payments/6b21c80957bf2fba6bb567f6/redeliver
Authorization: Bearer <jwt>
```

```json
201
{
  "success": true,
  "service": "payments-service",
  "data": {
    "id": "evt_40151d15-d944-4b79-a204-6c6aea3a3643",
    "type": "payment.succeeded",
    "createdAt": "2026-12-15T23:06:51.711Z",
    "data": {
      "paymentId": "6b21c80957bf2fba6bb567f6",
      "reference": "SF-PAY-EFF5256A",
      "status": "succeeded",
      "purpose": "wallet_topup",
      "amount": 150,
      "currency": "EGP",
      "userId": "6b21c6f1dcb79a50e3776b74",
      "referenceIds": [
        "6b21c6f1dcb79a50e3776b74"
      ]
    }
  },
  "meta": {
    "durationMs": 12,
    "timestamp": "2026-12-15T23:06:51.712Z"
  }
}
```

### wallet-service

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/wallets/me` | Balance | Customer JWT |
| GET | `/api/wallets/me/transactions` | History | Customer JWT |
| POST | `/api/wallets/topup` | Start a card top-up (AmountLimitPipe, Idempotency-Key) | Customer JWT + Idempotency-Key |
| POST | `/api/wallets/webhooks/payment` | Signed webhook from Payments | Signed webhook |
| POST | `/api/wallets/internal/debit` | Atomic debit for an order (409 if the balance is too low) | Internal key |
| POST | `/api/wallets/internal/refund` | Refund (orders cancelled, support) | Internal key |

#### Request / response examples (captured from the running system)

**GET /api/wallets/me** — Balance

```http
GET /api/wallets/me
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "wallet-service",
  "data": {
    "userId": "6b21c6f1dcb79a50e3776b74",
    "balance": 1680,
    "currency": "EGP"
  },
  "meta": {
    "durationMs": 4,
    "timestamp": "2026-12-15T23:06:51.725Z"
  }
}
```

**GET /api/wallets/me/transactions** — History

```http
GET /api/wallets/me/transactions
Authorization: Bearer <jwt>
```

```json
200
{
  "success": true,
  "service": "wallet-service",
  "data": [
    {
      "id": "6b21c80ab6ee7ecbce7840bf",
      "type": "credit",
      "amount": 150,
      "reason": "Wallet top-up",
      "reference": "topup:6b21c80957bf2fba6bb567f6",
      "balanceAfter": 1680,
      "at": "2026-12-15T23:06:50.197Z"
    },
    {
      "id": "6b21c807b6ee7ecbce7840bb",
      "type": "debit",
      "amount": 133,
      "reason": "Order RZMJ — Koshary Corner",
      "reference": "order:6b21c807293a8dfa84add76e",
      "balanceAfter": 1530,
      "at": "2026-12-15T23:06:47.500Z"
    },
    "… (7 more)"
  ],
  "meta": {
    "durationMs": 6,
    "timestamp": "2026-12-15T23:06:51.734Z"
  }
}
```

**POST /api/wallets/topup** — Start a card top-up (AmountLimitPipe, Idempotency-Key)

```http
POST /api/wallets/topup
Authorization: Bearer <jwt>
Idempotency-Key: 5f0c2a5e-docs-demo

{
  "amount": 250
}
```

```json
201
{
  "success": true,
  "service": "wallet-service",
  "data": {
    "paymentId": "6b21c80b57bf2fba6bb5680a",
    "reference": "SF-PAY-F2E4CFA5",
    "status": "pending",
    "checkoutUrl": "http://localhost:4000/api/payments/mockpay/checkout/6b21c80b57bf2fba6bb5680a"
  },
  "meta": {
    "durationMs": 9,
    "timestamp": "2026-12-15T23:06:51.747Z"
  }
}
```

**POST /api/wallets/webhooks/payment** — Signed webhook from Payments

```http
POST /api/wallets/webhooks/payment
content-type: application/json
x-sufra-signature: t=1797367729,v1=cce8375537…(HMAC-SHA256 of "t.rawBody" with WEBHOOK_SECRET)
x-sufra-event: payment.succeeded
x-sufra-delivery: evt_02f3842e…#1

{
  "id": "evt_9a1e…",
  "type": "payment.succeeded",
  "data": { "paymentId": "6b21a701…", "status": "succeeded", "purpose": "wallet_topup", "amount": 250, "userId": "6b21a6b5…" }
}
```

```json
200 OK
{ "success": true, "service": "wallet-service", "data": { "received": true, "credited": 250, "balance": 2268 } }

Redelivered event -> { "received": true, "duplicate": true } (the transaction reference already exists, balance unchanged)
```

**POST /api/wallets/internal/debit** — Atomic debit for an order (409 if the balance is too low)

```http
POST /api/wallets/internal/debit
x-internal-key: <INTERNAL_API_KEY>   (service-to-service, blocked at the gateway)

{
  "userId": "6b21c6f1dcb79a50e3776b74",
  "amount": 10,
  "reference": "docs:demo",
  "reason": "Docs demo debit"
}
```

```json
200
{
  "success": true,
  "service": "wallet-service",
  "data": {
    "applied": true,
    "balance": 1670
  },
  "meta": {
    "durationMs": 11,
    "timestamp": "2026-12-15T23:06:51.760Z"
  }
}
```

**POST /api/wallets/internal/refund** — Refund (orders cancelled, support)

```http
POST /api/wallets/internal/refund
x-internal-key: <INTERNAL_API_KEY>   (service-to-service, blocked at the gateway)

{
  "userId": "6b21c6f1dcb79a50e3776b74",
  "amount": 10,
  "reference": "refund:docs:demo",
  "reason": "Docs demo refund"
}
```

```json
200
{
  "success": true,
  "service": "wallet-service",
  "data": {
    "applied": true,
    "balance": 1680
  },
  "meta": {
    "durationMs": 8,
    "timestamp": "2026-12-15T23:06:51.770Z"
  }
}
```

## 4. Database schemas

### Database `sufra_payments` (payments-service)

**Collection `payments`**

| Field | Type / notes |
|---|---|
| `reference` | string, e.g. SF-PAY-0B165960 |
| `userId` | string |
| `amount / currency` | number / "EGP" |
| `purpose` | order | wallet_topup |
| `description` | string |
| `referenceIds` | string[] (order id or user id) |
| `notifyUrl` | where the outgoing webhook goes |
| `status` | pending | succeeded | failed | refunded |
| `provider / providerTxnId / cardLast4` | provider data |
| `settledAt` | date or null |

**Collection `webhook_deliveries`**

| Field | Type / notes |
|---|---|
| `paymentId` | string |
| `direction` | incoming | outgoing |
| `eventId / eventType` | e.g. evt_..., payment.succeeded |
| `url` | receiver |
| `attempt` | number (retries 1, 2, 3 with back-off) |
| `responseStatus / success / durationMs / error` | result |
| `signature` | t=..,v1=.. header that was sent |
| `payload` | object |

**Collection `processed_events`**

| Field | Type / notes |
|---|---|
| `eventId` | string, unique: makes the incoming webhook idempotent |

### Database `sufra_wallet` (wallet-service)

**Collection `wallets`**

| Field | Type / notes |
|---|---|
| `userId` | string, unique |
| `balance` | number (EGP), never below 0 |
| `currency` | "EGP" |

**Collection `transactions`**

| Field | Type / notes |
|---|---|
| `userId` | string |
| `type` | credit | debit |
| `amount` | number |
| `reason` | string |
| `reference` | string, unique per operation (no double debit/refund) |
| `balanceAfter` | number |
| `idempotencyKey` | string or null |

## 5. Real-time feature

**Method:** Webhooks (server-to-server HTTP callbacks, HMAC-SHA256 signed)

**Why this method:** A card payment finishes on the provider's side, not in our request. The provider must tell us later, so it calls a URL of ours: a webhook. It is the only real-time method that connects two back-ends, and it is how Stripe, Paymob and Fawry work. Signatures prove who sent it; event ids make duplicates harmless.

**Event flow:**

1. Orders or Wallet calls POST /api/payments/internal/intents and gets a checkoutUrl.
2. The customer pays on the MockPay page; MockPay answers the browser immediately.
3. About a second later MockPay sends the INCOMING webhook POST /api/payments/webhooks/mockpay with `x-mockpay-signature: t=..,v1=..`. ProviderSignatureGuard checks the HMAC and the timestamp; ProcessedEvent ignores duplicates.
4. Payments marks the payment succeeded and sends an OUTGOING webhook to notifyUrl (Orders or Wallet) signed with `x-sufra-signature`. Failures are retried 3 times with back-off; every attempt is logged.
5. The receiver verifies the signature and completes the work exactly once: the order goes to the kitchen, or the wallet is credited.

**How to test it:**

- Log in as customer@sufra.app, open /wallet and top up EGP 250; pay on the MockPay page.
- You return to /payments/<id>: "Confirming…" turns into "Paid" and the webhook timeline shows both hops.
- Log in as admin and open /admin/webhooks; press "Send again": the receiver answers duplicate: true and the balance does not change.

## 6. Next.js pages and rendering methods

| Page | Method | Why |
|---|---|---|
| `/payments/methods` | SSG | Fixed list of methods. |
| `/payments/stats` | ISR (60 s) | Totals only need to be roughly current. |
| `/payments/[id]` | SSR | A receipt must be exact and private: rendered with the cookie on each request; refreshes while pending. |
| `/wallet` | CSR | Private and interactive. |
| `/admin/webhooks` | CSR | Admin inspector, refreshes every 5 s. |

In the App Router: **SSG** = `export const dynamic = "force-static"` (+ `generateStaticParams` for dynamic routes), **ISR** = `export const revalidate = <seconds>`, **SSR** = `export const dynamic = "force-dynamic"`, **CSR** = a `"use client"` page that fetches in `useEffect`. Every page shows a small tag in the bottom-left corner with its rendering method and owner.

## 7. NestJS building blocks

### payments-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/payments/payments.controller.ts` | Public, internal, provider and admin routes |
| Service | `src/payments/payments.service.ts, src/webhooks/webhook-dispatcher.service.ts, signing.ts` | Intent / settle logic; outgoing signed webhooks with retries; HMAC helpers |
| Module | `src/payments/payments.module.ts` | Payment, WebhookDelivery, ProcessedEvent models |
| Pipes | `src/payments/luhn-card.pipe.ts` | LuhnCardPipe validates the card number (mod 10) |
| Interceptor | `src/payments/incoming-webhook-log.interceptor.ts` | Logs every incoming webhook with its result and duration |
| DTO | `src/payments/payments.dto.ts` | CreateIntentDto, MockPayDto, ProviderWebhookDto |
| Guard | `src/payments/provider-signature.guard.ts` | ProviderSignatureGuard: HMAC + 5-minute replay window |

### wallet-service

| Building block | File(s) | What it does |
|---|---|---|
| Controller | `src/wallet/wallet.controller.ts` | WalletController under /api/wallets |
| Service | `src/wallet/wallet.service.ts` | Atomic $inc with a balance condition; references make operations idempotent |
| Module | `src/wallet/wallet.module.ts` | Wallet + Transaction models |
| Pipes | `src/wallet/amount-limit.pipe.ts` | Top-ups: whole pounds, EGP 50 to 5,000 |
| Interceptor | `src/wallet/idempotency.interceptor.ts` | Replays the first response for a repeated Idempotency-Key |
| DTO | `src/wallet/wallet.dto.ts` | TopUpDto, InternalMoveDto, PaymentWebhookDto |
| Guard | `src/wallet/webhook-signature.guard.ts` | Verifies x-sufra-signature from Payments |

Shared infrastructure copied into each service under `src/common/`: `bootstrap.ts` (global ValidationPipe, AllExceptionsFilter, LoggingInterceptor, ResponseEnvelopeInterceptor, Swagger), `guards/` (JwtAuthGuard, RolesGuard, InternalKeyGuard), `decorators/` (@Roles, @CurrentUser, @SkipEnvelope), `pipes/parse-object-id.pipe.ts`, `http/internal-http.ts` (service-to-service client), `health/health.controller.ts`.

## 8. Integration with teammates' services

- **Orders (Member 2)** creates intents for card orders and receives the `payment.succeeded` webhook at `/api/orders/webhooks/payment`; it also uses `POST /api/wallets/internal/debit` and `/refund`.
- **Support (Member 6)** refunds customers through `POST /api/wallets/internal/refund`.
- Wallet uses Payments for top-ups (same owner), and every customer-facing money event is announced by **Notifications (Member 7)**.

Service-to-service calls go **directly** between services (not through the gateway) with `callService()` in `src/common/http/internal-http.ts` and the shared `x-internal-key` header, checked by `InternalKeyGuard`. The gateway removes that header from public traffic, so internal endpoints cannot be called from a browser. Base URLs come from environment variables (section 9).

## 9. Deployment

| Component | Platform | Online URL |
|---|---|---|
| payments-service | Render (free web service, Node 22) | `https://sufra-payments.onrender.com` (replace with your real URL) |
| wallet-service | Render (free web service, Node 22) | `https://sufra-wallet.onrender.com` (replace with your real URL) |
| API Gateway | Render | `https://sufra-gateway.onrender.com` |
| Frontend | Vercel | `https://<your-project>.vercel.app` |
| Databases | MongoDB Atlas (M0 free cluster) | one database per service |

**Environment variable names** (no secrets):

- `payments-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`, `WEBHOOK_SECRET`, `MOCKPAY_SECRET`, `GATEWAY_PUBLIC_URL`, `FRONTEND_URL`, `PUBLIC_URL` (optional)
- `wallet-service`: `PORT` (set by Render), `MONGODB_URI`, `DB_NAME` (optional, defaults to the service database), `JWT_SECRET`, `INTERNAL_API_KEY`, `WEBHOOK_SECRET`, `PAYMENTS_SERVICE_URL`, `PUBLIC_URL` (optional)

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

![12-payment-methods-ssg](screenshots/12-payment-methods-ssg.png)
*payment methods ssg*

![13-payment-stats-isr](screenshots/13-payment-stats-isr.png)
*payment stats isr*

![14-payment-receipt-ssr-webhooks](screenshots/14-payment-receipt-ssr-webhooks.png)
*payment receipt ssr webhooks*

![15-wallet-csr](screenshots/15-wallet-csr.png)
*wallet csr*

![16-webhook-inspector-csr](screenshots/16-webhook-inspector-csr.png)
*webhook inspector csr*
