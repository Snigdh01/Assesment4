# Project memory

## Product intent & audience

- **MarketSphere**: e-commerce marketplace (Vite + React) capstone built to satisfy the full A01–A15 assessment list ("Assessment Integration And UI Enhancement").
- All 15 assessment scopes built: catalog + storefront, Supabase backend, atomic inventory, sandbox payments + webhook, pricing service, Docker/CI, test suite.
- Target: production-ready, error-free, GitHub-push-ready, visually striking with "cool effects."
- New "Quality" view added: in-app test dashboard showing the 19 automated checks from frontend + pricing service suites, with pass/fail pills, per-check timing, and summary cards (total checks, passing count, suite count).

## Brand personality & voice

- Premium, polished, intentional — avoid generic feel (per `.bolt/prompt`).
- Assistant replies: concise, status-oriented, honest about what was/wasn't verifiable in-sandbox.

## Visual design & UX direction

- **Midnight premium** dark theme (user approved); new Quality dashboard matches it.
- Real product photography on storefront cards; Lucide icons for logos/UI.
- Responsive layout with interactive drawers/panels (AI assistant panel, cart) and a sidebar with the Quality screen.
- Storefront interactions: live search, category filters, favorites, cart, promo codes (`SPHERE10`), sandbox checkout.
- Toast notifications bottom-of-screen; visible "Reserving stock…" loading states; graceful fallbacks for AI panel.
- Invalid promo codes show a clear message (shared pricing module wired into cart); returns "Approve exchange" advances the state machine and notifies the customer.
- Stack: Vite + React (JSX, Tailwind, lucide-react, `@/` alias per `.bolt/prompt`) + Supabase backend.

## Decisions, constraints & rationale

- Backend: Supabase PostgreSQL; 9 tables with RLS, indexes, FK constraints; deterministic seed of six catalog products.
- Inventory: atomic reservation RPC `reserve_marketplace_stock` with elevated privileges; browsers have no write access to stock tables.
- RLS: financial ledgers and catalog read-only to anon; visitors can only insert orders and return requests; stock changes only via guarded reservation function.
- Payments: sandbox checkout persisting real orders, dedup via `provider_event_id`; server-side webhook cryptographically verifies provider signature, ignores replayed events, deployed to Supabase; second endpoint issues sandbox tracking numbers.
- Python FastAPI pricing microservice (promo pricing, seller commissions, recommendations) with validation, its own Dockerfile, and pytest suite.
- Dockerfiles for web app + pricing service, compose file, two GitHub Actions pipelines (checks/tests on change; GitHub Pages publish on push).
- 22 tests total (frontend logic + pricing service math + webhook verification edge cases). Shared pricing module is the single source of truth for cart pricing.
- README documents full setup from fresh clone (env file, DB migrations, dev server, Docker, CI) — not yet updated for the Quality screen.
- Verification status: typecheck, linter, production build, 14 frontend tests pass in-sandbox; pytest and Docker couldn't run in-sandbox (no Python installer / Docker daemon) but run in CI. One transient dev-server-restart error observed during the Quality build was ruled harmless (final build passed).
- No extra UI/icon packages unless required (per `.bolt/prompt`).

## Open questions & assumptions

- Quality dashboard currently uses a built-in snapshot of test results; backing it with a database table (auto-refresh from real test runs) and README update are offered as next steps, not yet done.
- Deployment target beyond GitHub Pages undecided; remote GitHub repo URL/visibility not provided; live RPC smoke test not run in-sandbox (no credentials on disk).