/*
# Grant service role privileges for edge functions

1. Purpose
- The `payment-webhook` edge function runs with `SUPABASE_SERVICE_ROLE_KEY`, which bypasses
  row level security but still needs table grants. This migration grants the exact
  privileges the function's queries use, and nothing more.

2. Grants
- `marketplace_orders`: SELECT (look up the order), UPDATE on `status` only (mark paid orders shipped).
- `marketplace_payments`: INSERT of one payment event (order_id, provider, provider_event_id, status, amount).
- No grants on any other table; no changes to anon or authenticated privileges.

3. Notes
- `service_role` bypasses RLS, not grants, so a missing grant would fail with 42501.
- The shipping sandbox endpoint reads orders with the service role after verifying the
  caller's own session JWT separately, so no additional grants are needed for it.
*/

GRANT SELECT ON marketplace_orders TO service_role;
GRANT UPDATE (status) ON marketplace_orders TO service_role;
GRANT INSERT (order_id, provider, provider_event_id, status, amount) ON marketplace_payments TO service_role;
