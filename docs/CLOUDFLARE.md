# Frontend on Cloudflare Workers

The Next.js frontend runs on **Cloudflare Workers** through the official OpenNext adapter (`@opennextjs/cloudflare`). The backend (gateway, auth and the 14 microservices) stays on Render with MongoDB Atlas, exactly as in `DEPLOYMENT.md`. Everything below uses the **free** Workers plan; no credit card is needed.

```
Browser ──► Cloudflare Workers (Next.js: SSR, SSG, ISR, CSR)
   │                 │  server-side fetches (SSR / ISR)
   │                 ▼
   └──────────► API Gateway on Render ──► 15 services ──► MongoDB Atlas
     real-time: SSE, long polling, WebSockets go straight from the browser to the gateway
```

## How each rendering method runs on Cloudflare

| Method | On Cloudflare |
|---|---|
| SSG (`force-static`, `generateStaticParams`) | Pre-rendered at build time, stored in **Workers KV**, served from the cache |
| ISR (`revalidate = N`) | Served from **KV**; after N seconds the next visit triggers a background regeneration through a queue in a **Durable Object**, then KV holds the new page |
| SSR (`force-dynamic`) | Rendered by the Worker on every request, reading the login cookie |
| CSR (`'use client'`) | Static shell from Workers static assets; data fetched in the browser |

This was tested in the local Workers runtime (`npm run cf:preview`): every page rendered correctly, and an ISR page (`/couriers`, 30 s) picked up a real data change after its revalidate time, without a redeploy.

Files added in `frontend/`:

| File | Purpose |
|---|---|
| `wrangler.jsonc` | Worker name `sufra`, static assets, KV namespace for the cache, the Durable Object queue (SQLite class: allowed on the free plan) |
| `open-next.config.ts` | Tells OpenNext to use the KV cache and the Durable Object queue |
| `public/_headers` | Long cache headers for `/_next/static/*` |
| `.dev.vars.example` | Local variables for `cf:preview` |
| `package.json` scripts | `cf:build`, `cf:preview`, `cf:deploy`, `cf:typegen` |

`npm run dev` and `npm run build` still work exactly as before; Vercel is still possible.

## Before you start
1. The backend is deployed on Render and seeded (`DEPLOYMENT.md`, steps 1–3). Copy the gateway URL, e.g. `https://sufra-gateway.onrender.com`.
2. The code is on GitHub.
3. A free Cloudflare account: https://dash.cloudflare.com/sign-up

## Option A (recommended, works from Windows): Cloudflare builds from GitHub
The OpenNext adapter does not fully support native Windows builds, so let Cloudflare build on its own Linux machines.

1. **Create the cache store.** Dashboard → **Storage & databases → Workers KV → Create instance**. Name: `sufra-cache`. Copy its **ID**.
2. Paste the ID into `frontend/wrangler.jsonc` in place of `PASTE_YOUR_KV_NAMESPACE_ID_HERE`, then commit and push. The ID is not a secret.
3. Dashboard → **Workers & Pages → Create application → Import a repository** → connect GitHub → choose the repository.
4. Fill in:
   - **Project name:** `sufra` (it must match `"name"` in `wrangler.jsonc`)
   - **Root directory:** `frontend`
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx opennextjs-cloudflare deploy`
   - **Build variable:** `NEXT_PUBLIC_GATEWAY_URL` = your Render gateway URL
5. **Save and Deploy.** When it finishes, the site is at `https://sufra.<your-subdomain>.workers.dev`.
6. On Render, open **payments-service → Environment** and set `FRONTEND_URL` to that address (MockPay sends the customer back there after paying).
7. Every push to GitHub now builds and deploys again.

## Option B: deploy from your terminal (macOS, Linux or WSL)
```bash
cd frontend
npx wrangler login                                  # opens the browser once
npx wrangler kv namespace create sufra-cache        # paste the printed id into wrangler.jsonc
NEXT_PUBLIC_GATEWAY_URL=https://sufra-gateway.onrender.com npm run cf:deploy
```
`cf:deploy` builds, uploads the pre-rendered pages to KV, and deploys the Worker.

## Test it locally first (optional)
```bash
cd frontend
cp .dev.vars.example .dev.vars
NEXT_PUBLIC_GATEWAY_URL=http://localhost:4000 npm run cf:preview    # http://localhost:8787
```
This runs the real Workers runtime (workerd) with a local KV and Durable Object.

## Limits to know
- **The backend must be awake during the build**, because SSG/ISR pages fetch data at build time. Run `npm run warmup` (or open `/api/status`) before deploying; otherwise those pages show their empty state until ISR refreshes them.
- **CPU time:** the free plan gives a Worker **10 ms of CPU per request**. Cached pages (SSG/ISR) use almost none, but server-rendered pages do the most work. If an SSR page shows Cloudflare error **1102** ("Worker exceeded resource limits"), either upgrade to **Workers Paid ($5/month)**, which allows up to 5 minutes of CPU per request, or host the frontend on Vercel instead (`DEPLOYMENT.md`, step 4).
- **Cache consistency:** KV is eventually consistent, so after a revalidation some regions can show the previous version for up to about a minute. That is fine for this project. R2 is the stronger option, but it needs a payment method on the account.
- The free plan allows 100,000 requests per day.

## Why the backend is not on Cloudflare
The 16 NestJS services are long-running Node servers (socket.io, SSE, Mongoose connections). On Cloudflare that requires **Containers**, which run only on the Workers Paid plan. Render's free plan runs them as they are.
