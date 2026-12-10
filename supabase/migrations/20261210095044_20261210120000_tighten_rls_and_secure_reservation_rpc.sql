/*
# Tighten marketplace access control and secure the reservation RPC

1. Purpose
- This starter has no sign-in, so far every table allowed full anonymous CRUD. This migration
  narrows what the browser roles can actually do, matching the operations the app performs.

2. Reservation RPC change (`reserve_marketplace_stock`)
- Switched from SECURITY INVOKER to SECURITY DEFINER with a fixed `search_path = public`.
- The function already validates quantity and uses `SELECT … FOR UPDATE`, so running as the
  owner is safe and removes the need for callers to hold UPDATE on `marketplace_products`
  or INSERT on `marketplace_reservations`.
- Added an upper quantity bound (1–100) so callers cannot request absurd quantities.

3. Privilege changes (grants are the effective gate; policies are aligned too)
- Every table: revoked UPDATE and DELETE from `anon` and `authenticated`.
- `marketplace_payments` and `marketplace_commissions` (financial ledgers): SELECT only.
- `marketplace_reservations`: SELECT only (the RPC writes on the caller's behalf).
- Catalog tables (`marketplace_sellers`, `marketplace_products`, `marketplace_variants`):
  SELECT only; the browser never edits the catalog.
- `marketplace_orders` and `marketplace_returns`: SELECT + INSERT (checkout and opening a
  return request). No updates or deletes from the browser.
- `marketplace_order_items`: SELECT only for now (line items are written by future server flows).
- EXECUTE on the RPC revoked from PUBLIC and granted to `anon, authenticated` explicitly.

4. Security notes
- Row level security stays enabled on all nine tables; all SELECT policies remain in place.
- The SECURITY DEFINER function validates its inputs (quantity bounds, idempotency key
  length) and never takes a caller-controlled actor parameter, which is the safe pattern
  for this single-tenant demo.
- A production multi-user deployment must still replace the `USING (true)` read policies
  with owner/seller membership predicates.
*/

CREATE OR REPLACE FUNCTION reserve_marketplace_stock(p_product_id uuid, p_quantity integer, p_reservation_key text)
RETURNS TABLE (reservation_id uuid, remaining_stock integer, reservation_status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_stock integer;
  existing marketplace_reservations;
BEGIN
  IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 100 OR p_reservation_key IS NULL OR char_length(p_reservation_key) < 8 THEN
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

REVOKE EXECUTE ON FUNCTION reserve_marketplace_stock(uuid, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION reserve_marketplace_stock(uuid, integer, text) TO anon, authenticated;

REVOKE UPDATE, DELETE ON marketplace_sellers, marketplace_products, marketplace_variants, marketplace_reservations, marketplace_orders, marketplace_order_items, marketplace_payments, marketplace_returns, marketplace_commissions FROM anon, authenticated;

REVOKE INSERT ON marketplace_sellers, marketplace_products, marketplace_variants, marketplace_reservations, marketplace_order_items, marketplace_payments, marketplace_commissions FROM anon, authenticated;

GRANT SELECT ON marketplace_sellers, marketplace_products, marketplace_variants, marketplace_reservations, marketplace_orders, marketplace_order_items, marketplace_payments, marketplace_returns, marketplace_commissions TO anon, authenticated;

GRANT INSERT ON marketplace_orders, marketplace_returns TO anon, authenticated;

DROP POLICY IF EXISTS "demo insert sellers" ON marketplace_sellers;
DROP POLICY IF EXISTS "demo update sellers" ON marketplace_sellers;
DROP POLICY IF EXISTS "demo delete sellers" ON marketplace_sellers;
DROP POLICY IF EXISTS "demo insert products" ON marketplace_products;
DROP POLICY IF EXISTS "demo update products" ON marketplace_products;
DROP POLICY IF EXISTS "demo delete products" ON marketplace_products;
DROP POLICY IF EXISTS "demo insert variants" ON marketplace_variants;
DROP POLICY IF EXISTS "demo update variants" ON marketplace_variants;
DROP POLICY IF EXISTS "demo delete variants" ON marketplace_variants;
DROP POLICY IF EXISTS "demo insert reservations" ON marketplace_reservations;
DROP POLICY IF EXISTS "demo update reservations" ON marketplace_reservations;
DROP POLICY IF EXISTS "demo delete reservations" ON marketplace_reservations;
DROP POLICY IF EXISTS "demo update orders" ON marketplace_orders;
DROP POLICY IF EXISTS "demo delete orders" ON marketplace_orders;
DROP POLICY IF EXISTS "demo insert order items" ON marketplace_order_items;
DROP POLICY IF EXISTS "demo update order items" ON marketplace_order_items;
DROP POLICY IF EXISTS "demo delete order items" ON marketplace_order_items;
DROP POLICY IF EXISTS "demo insert payments" ON marketplace_payments;
DROP POLICY IF EXISTS "demo update payments" ON marketplace_payments;
DROP POLICY IF EXISTS "demo delete payments" ON marketplace_payments;
DROP POLICY IF EXISTS "demo update returns" ON marketplace_returns;
DROP POLICY IF EXISTS "demo delete returns" ON marketplace_returns;
DROP POLICY IF EXISTS "demo insert commissions" ON marketplace_commissions;
DROP POLICY IF EXISTS "demo update commissions" ON marketplace_commissions;
DROP POLICY IF EXISTS "demo delete commissions" ON marketplace_commissions;
