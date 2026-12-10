# MarketSphere

Multi-vendor commerce, inventory & order platform — combined assessments 1–15 capstone.

## Overview

A production-quality multi-vendor marketplace with:

- **Customer storefront** — product discovery, search, filtering, cart, sandbox checkout, and promo codes
- **Seller operations** — inventory ledger with atomic stock reservation (prevents overselling)
- **Order management** — fulfillment state machine, mark-shipped workflow, and order records persisted to PostgreSQL
- **Returns centre** — return requests driven by an explicit state machine (requested → approved → refunded, or rejected)
- **Pricing service** — Python FastAPI microservice for promo pricing, seller commissions, and recommendations
- **Payment webhook** — server-side HMAC-SHA256 verified webhook with replay protection
- **Sphere assistant** — workspace-grounded AI assistant with graceful fallback when unavailable
- **Durable data layer** — PostgreSQL via Supabase with RLS on every table, browser-scoped grants, and an idempotent reservation RPC

## Architecture

```
Browser (React + Vite + Tailwind)
        │
        ├─ @supabase/supabase-js (anon key)
        │        ↓
        │  Supabase PostgREST / RPC → PostgreSQL (9 tables, RLS, atomic reservations)
        │
        ├─ payment-webhook (Supabase Edge Function, HMAC-verified)
        └─ pricing-service (Python FastAPI, Dockerized)
                 ├─ POST /pricing/promo
                 ├─ POST /commissions/calculate
                 └─ POST /recommendations
```

The `reserve_marketplace_stock` RPC uses `SELECT … FOR UPDATE` on the product row so two simultaneous checkouts for the last unit serialise correctly. Duplicate calls with the same `reservation_key` are idempotent. The storefront's Reserve and checkout actions call this RPC directly, so stock and orders persist in the database.

## Quick start

### Web app

```bash
# 1. Install dependencies
npm install

# 2. Copy env template and fill in your project values
cp .env.example .env

# 3. Apply the database migrations (runs automatically in hosted environments)
# Supabase: dashboard → SQL editor → run every file in supabase/migrations, in name order

# 4. Start dev server
npm run dev
```

The app is live at `http://localhost:5173`.

### Pricing service (optional, assessments 05–06)

```bash
pip install -r services/pricing/requirements.txt
uvicorn services.pricing.main:app --reload   # or: cd services/pricing && uvicorn main:app
```

Interactive API docs (OpenAPI/Swagger) are served at `http://localhost:8000/docs`.

### Everything with Docker (optional, assessment 09)

```bash
docker compose up --build
# web → http://localhost:8080, pricing → http://localhost:8000/docs
```

## Available commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript type check |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |
| `npm run preview` | Preview production build |

## Test suite (assessment 12)

- `tests/lib.test.ts` — 14 vitest cases covering promo pricing (valid, invalid, case-insensitive, floor-at-zero), the return state machine (legal transitions, rejected terminal, skip-blocks, invalid-throws), and webhook signature verification (genuine, tampered, wrong secret, missing header).
- `tests/test_pricing_service.py` — 8 pytest cases covering the pricing service's health check, promo application, commission math (default and custom rates), input validation, and category-based recommendations.

## Assessment coverage

| Assessment | Coverage |
|---|---|
| 01 – Storefront & seller UI | Full responsive UI: discovery, cart, checkout, orders, inventory, returns |
| 02 – Commerce backend APIs | Supabase row-level operations: orders, reservations, returns |
| 03 – Database model | Products, SKUs, sellers, reservations, orders, payments, returns, commissions |
| 04 – Marketplace security | RLS on every table; browser roles are read-only except order/return creation; server-side stock guard; sandbox payment only |
| 05/06 – Pricing service | Python FastAPI: promo codes, seller commissions, recommendations; OpenAPI docs at `/docs` |
| 07 – Inventory reservation | Idempotent `reserve_marketplace_stock` RPC with `SELECT … FOR UPDATE`, invoked by the storefront |
| 08 – Payments & shipping | HMAC-SHA256 verified webhook edge function with replay protection; sandbox shipment endpoint |
| 09 – Containerization | Dockerfiles for web and pricing service; docker-compose orchestration |
| 10/11 – CI/CD | GitHub Actions: CI (typecheck, lint, tests, build) and Deploy (GitHub Pages publish) |
| 12 – Commerce test suite | Vitest + pytest suites (22 tests total): overselling guard, promo logic, return state machine, webhook signatures |
| 15 – Capstone challenge | Two simultaneous checkouts for the last unit → one reservation wins; idempotency key prevents double stock deduction |

## Database schema

| Table | Purpose |
|---|---|
| `marketplace_sellers` | Seller profiles and commission rates |
| `marketplace_products` | Product catalog with live stock count |
| `marketplace_variants` | SKU-level variants with unique sku codes |
| `marketplace_reservations` | Idempotent stock holds with expiry |
| `marketplace_orders` | Order headers with state machine |
| `marketplace_order_items` | Immutable line items |
| `marketplace_payments` | Sandbox payment events (deduplicated by `provider_event_id`) |
| `marketplace_returns` | Return and refund requests |
| `marketplace_commissions` | Seller commission ledger |

## Assumptions and limitations

- Authentication is not required for this demonstration. Production multi-user deployments should replace `TO anon, authenticated USING (true)` read policies with owner and role predicates before launch.
- Browser roles can create orders and return requests and read every table; all other writes (stock changes, payments, commissions, catalog edits) happen server-side only.
- The payment webhook is a sandbox. Point it at a real provider by swapping the HMAC secret for the provider's signing key and verifying against their canonical payload format.
- The Sphere assistant response logic is deterministic. A production integration should proxy to an LLM through a Supabase Edge Function so provider credentials stay server-side.
- Commission ledger rows and payment events are recorded by the server-side webhook and future flows; the current UI reads but does not write them.
- The pricing service is a standalone demo with an in-memory catalog; a production deployment would read the catalog from the database.
- All data is synthetic. No real financial credentials, personal data, or medical records are used.
