/*
# Create MarketSphere commerce core

1. New tables
- `marketplace_sellers`: seller profiles, onboarding state, and commission configuration.
- `marketplace_products`: public catalog products with current price and stock totals.
- `marketplace_variants`: SKU-level product variants.
- `marketplace_reservations`: idempotent inventory reservations with expiry state.
- `marketplace_orders`: checkout and fulfillment order headers.
- `marketplace_order_items`: immutable order line items.
- `marketplace_payments`: sandbox payment event records.
- `marketplace_returns`: customer return and refund requests.
- `marketplace_commissions`: seller commission ledger entries.

2. Integrity and concurrency
- UUID primary keys, foreign keys, non-negative money/quantity checks, unique SKU and idempotency keys.
- `reserve_marketplace_stock` locks the product row before decrementing available stock, preventing overselling when two checkouts compete for the final unit.
- Payment provider event IDs and reservation keys are unique so retries do not duplicate financial or stock records.

3. Security
- Row level security is enabled on every table.
- This starter is intentionally a single-tenant demonstration without sign-in, so the anon and authenticated roles receive CRUD access to synthetic marketplace records. Production multi-user deployments should replace the shared policies with owner and seller membership predicates before launch.
- The reservation RPC is explicitly granted to the demo roles and only accepts positive quantities and a caller-supplied idempotency key.

4. Notes
- All data is synthetic and sandbox-oriented.
- The schema is additive and safe to re-run with `IF NOT EXISTS` and replaceable policies.
*/

CREATE TABLE IF NOT EXISTS marketplace_sellers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended')),
  commission_rate numeric(5,2) NOT NULL DEFAULT 10 CHECK (commission_rate >= 0 AND commission_rate <= 100),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketplace_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES marketplace_sellers(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 160),
  category text NOT NULL,
  price numeric(12,2) NOT NULL CHECK (price >= 0),
  compare_at numeric(12,2) CHECK (compare_at IS NULL OR compare_at >= price),
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketplace_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES marketplace_products(id) ON DELETE CASCADE,
  sku text NOT NULL UNIQUE CHECK (char_length(sku) BETWEEN 2 AND 80),
  option_values jsonb NOT NULL DEFAULT '{}'::jsonb,
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketplace_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES marketplace_products(id) ON DELETE RESTRICT,
  reservation_key text NOT NULL UNIQUE CHECK (char_length(reservation_key) BETWEEN 8 AND 160),
  quantity integer NOT NULL CHECK (quantity > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'released', 'converted', 'expired')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketplace_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  customer_name text NOT NULL CHECK (char_length(customer_name) BETWEEN 2 AND 120),
  status text NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'shipped', 'delivered', 'cancelled', 'return_requested')),
  total_amount numeric(12,2) NOT NULL CHECK (total_amount >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketplace_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES marketplace_products(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketplace_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES marketplace_orders(id) ON DELETE RESTRICT,
  provider text NOT NULL DEFAULT 'sandbox',
  provider_event_id text NOT NULL UNIQUE,
  status text NOT NULL CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketplace_returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES marketplace_orders(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 500),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected', 'refunded')),
  refund_amount numeric(12,2) CHECK (refund_amount IS NULL OR refund_amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketplace_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES marketplace_sellers(id) ON DELETE RESTRICT,
  order_id uuid NOT NULL REFERENCES marketplace_orders(id) ON DELETE RESTRICT,
  gross_amount numeric(12,2) NOT NULL CHECK (gross_amount >= 0),
  commission_amount numeric(12,2) NOT NULL CHECK (commission_amount >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'payable', 'paid', 'reversed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (seller_id, order_id)
);

CREATE INDEX IF NOT EXISTS marketplace_products_category_idx ON marketplace_products(category, active);
CREATE INDEX IF NOT EXISTS marketplace_products_seller_idx ON marketplace_products(seller_id, active);
CREATE INDEX IF NOT EXISTS marketplace_reservations_product_status_idx ON marketplace_reservations(product_id, status, expires_at);
CREATE INDEX IF NOT EXISTS marketplace_orders_status_created_idx ON marketplace_orders(status, created_at DESC);
CREATE INDEX IF NOT EXISTS marketplace_order_items_order_idx ON marketplace_order_items(order_id);
CREATE INDEX IF NOT EXISTS marketplace_commissions_seller_status_idx ON marketplace_commissions(seller_id, status);

CREATE OR REPLACE FUNCTION reserve_marketplace_stock(p_product_id uuid, p_quantity integer, p_reservation_key text)
RETURNS TABLE (reservation_id uuid, remaining_stock integer, reservation_status text)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  current_stock integer;
  existing marketplace_reservations;
BEGIN
  IF p_quantity <= 0 OR char_length(p_reservation_key) < 8 THEN
    RAISE EXCEPTION 'Invalid reservation request';
  END IF;

  SELECT r.* INTO existing
  FROM marketplace_reservations r
  WHERE r.reservation_key = p_reservation_key;

  IF existing.id IS NOT NULL THEN
    RETURN QUERY SELECT existing.id, p.stock, existing.status
    FROM marketplace_products p
    WHERE p.id = existing.product_id;
    RETURN;
  END IF;

  SELECT stock INTO current_stock
  FROM marketplace_products
  WHERE id = p_product_id
  FOR UPDATE;

  IF current_stock IS NULL THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  IF current_stock < p_quantity THEN
    RAISE EXCEPTION 'Insufficient stock';
  END IF;

  UPDATE marketplace_products
  SET stock = stock - p_quantity
  WHERE id = p_product_id;

  RETURN QUERY
  INSERT INTO marketplace_reservations(product_id, reservation_key, quantity, expires_at)
  VALUES (p_product_id, p_reservation_key, p_quantity, now() + interval '15 minutes')
  RETURNING id, (current_stock - p_quantity), status;
END;
$$;

ALTER TABLE marketplace_sellers ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_commissions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON marketplace_sellers, marketplace_products, marketplace_variants, marketplace_reservations, marketplace_orders, marketplace_order_items, marketplace_payments, marketplace_returns, marketplace_commissions TO anon, authenticated;
GRANT EXECUTE ON FUNCTION reserve_marketplace_stock(uuid, integer, text) TO anon, authenticated;

DROP POLICY IF EXISTS "demo read sellers" ON marketplace_sellers;
CREATE POLICY "demo read sellers" ON marketplace_sellers FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "demo insert sellers" ON marketplace_sellers;
CREATE POLICY "demo insert sellers" ON marketplace_sellers FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "demo update sellers" ON marketplace_sellers;
CREATE POLICY "demo update sellers" ON marketplace_sellers FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "demo delete sellers" ON marketplace_sellers;
CREATE POLICY "demo delete sellers" ON marketplace_sellers FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "demo read products" ON marketplace_products;
CREATE POLICY "demo read products" ON marketplace_products FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "demo insert products" ON marketplace_products;
CREATE POLICY "demo insert products" ON marketplace_products FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "demo update products" ON marketplace_products;
CREATE POLICY "demo update products" ON marketplace_products FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "demo delete products" ON marketplace_products;
CREATE POLICY "demo delete products" ON marketplace_products FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "demo read variants" ON marketplace_variants;
CREATE POLICY "demo read variants" ON marketplace_variants FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "demo insert variants" ON marketplace_variants;
CREATE POLICY "demo insert variants" ON marketplace_variants FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "demo update variants" ON marketplace_variants;
CREATE POLICY "demo update variants" ON marketplace_variants FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "demo delete variants" ON marketplace_variants;
CREATE POLICY "demo delete variants" ON marketplace_variants FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "demo read reservations" ON marketplace_reservations;
CREATE POLICY "demo read reservations" ON marketplace_reservations FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "demo insert reservations" ON marketplace_reservations;
CREATE POLICY "demo insert reservations" ON marketplace_reservations FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "demo update reservations" ON marketplace_reservations;
CREATE POLICY "demo update reservations" ON marketplace_reservations FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "demo delete reservations" ON marketplace_reservations;
CREATE POLICY "demo delete reservations" ON marketplace_reservations FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "demo read orders" ON marketplace_orders;
CREATE POLICY "demo read orders" ON marketplace_orders FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "demo insert orders" ON marketplace_orders;
CREATE POLICY "demo insert orders" ON marketplace_orders FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "demo update orders" ON marketplace_orders;
CREATE POLICY "demo update orders" ON marketplace_orders FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "demo delete orders" ON marketplace_orders;
CREATE POLICY "demo delete orders" ON marketplace_orders FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "demo read order items" ON marketplace_order_items;
CREATE POLICY "demo read order items" ON marketplace_order_items FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "demo insert order items" ON marketplace_order_items;
CREATE POLICY "demo insert order items" ON marketplace_order_items FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "demo update order items" ON marketplace_order_items;
CREATE POLICY "demo update order items" ON marketplace_order_items FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "demo delete order items" ON marketplace_order_items;
CREATE POLICY "demo delete order items" ON marketplace_order_items FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "demo read payments" ON marketplace_payments;
CREATE POLICY "demo read payments" ON marketplace_payments FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "demo insert payments" ON marketplace_payments;
CREATE POLICY "demo insert payments" ON marketplace_payments FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "demo update payments" ON marketplace_payments;
CREATE POLICY "demo update payments" ON marketplace_payments FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "demo delete payments" ON marketplace_payments;
CREATE POLICY "demo delete payments" ON marketplace_payments FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "demo read returns" ON marketplace_returns;
CREATE POLICY "demo read returns" ON marketplace_returns FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "demo insert returns" ON marketplace_returns;
CREATE POLICY "demo insert returns" ON marketplace_returns FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "demo update returns" ON marketplace_returns;
CREATE POLICY "demo update returns" ON marketplace_returns FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "demo delete returns" ON marketplace_returns;
CREATE POLICY "demo delete returns" ON marketplace_returns FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "demo read commissions" ON marketplace_commissions;
CREATE POLICY "demo read commissions" ON marketplace_commissions FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "demo insert commissions" ON marketplace_commissions;
CREATE POLICY "demo insert commissions" ON marketplace_commissions FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "demo update commissions" ON marketplace_commissions;
CREATE POLICY "demo update commissions" ON marketplace_commissions FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "demo delete commissions" ON marketplace_commissions;
CREATE POLICY "demo delete commissions" ON marketplace_commissions FOR DELETE TO anon, authenticated USING (true);
