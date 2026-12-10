/*
# Seed MarketSphere catalog

1. Purpose
- The browser UI ships a six-product demo catalog. This migration creates the matching
  seller and product rows in the database (with explicit, stable UUIDs) so the
  `reserve_marketplace_stock` RPC operates on real rows and stock counts stay in sync
  between the interface and PostgreSQL.

2. New rows
- One seller: `North & Form` (active, 10% commission rate).
- Six products with explicit ids `11111111-1111-1111-1111-111111111101` through `...106`,
  names, categories, prices, and opening stock levels that mirror the storefront catalog.

3. Idempotency
- Inserts use `ON CONFLICT (id) DO NOTHING`, so re-running never duplicates or overwrites.

4. Security
- No policy or grant changes; the rows inherit the table's existing SELECT policies.
*/

INSERT INTO marketplace_sellers (id, name, status, commission_rate)
VALUES ('11111111-1111-1111-1111-111111111100', 'North & Form', 'active', 10)
ON CONFLICT (id) DO NOTHING;

INSERT INTO marketplace_products (id, seller_id, name, category, price, compare_at, stock, active)
VALUES
  ('11111111-1111-1111-1111-111111111101', '11111111-1111-1111-1111-111111111100', 'Arc Desk Lamp', 'Home', 148, 180, 24, true),
  ('11111111-1111-1111-1111-111111111102', '11111111-1111-1111-1111-111111111100', 'Sora Runner', 'Style', 124, 160, 8, true),
  ('11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111100', 'Transit Pack 24L', 'Travel', 96, NULL, 3, true),
  ('11111111-1111-1111-1111-111111111104', '11111111-1111-1111-1111-111111111100', 'Cobra Phone Stand', 'Desk', 72, NULL, 0, true),
  ('11111111-1111-1111-1111-111111111105', '11111111-1111-1111-1111-111111111100', 'Cloud Knit Blanket', 'Home', 88, NULL, 17, true),
  ('11111111-1111-1111-1111-111111111106', '11111111-1111-1111-1111-111111111100', 'Studio Carryall', 'Travel', 116, NULL, 12, true)
ON CONFLICT (id) DO NOTHING;
