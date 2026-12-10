import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null;

type ReservationResult = {
  ok: boolean;
  message?: string;
};

export async function reserveMarketplaceStock(productId: string, reservationKey: string): Promise<ReservationResult> {
  if (!supabase) return { ok: true };

  const { error } = await supabase.rpc('reserve_marketplace_stock', {
    p_product_id: productId,
    p_quantity: 1,
    p_reservation_key: reservationKey,
  });

  if (error) {
    console.warn('Inventory reservation was rejected', { code: error.code });
    return { ok: false, message: 'That item is no longer available.' };
  }

  return { ok: true };
}

export async function recordSandboxOrder(totalAmount: number, productIds: string[]): Promise<ReservationResult> {
  if (!supabase) return { ok: true };

  const orderNumber = `MS-${Date.now().toString().slice(-8)}`;
  for (const productId of productIds) {
    const reservation = await reserveMarketplaceStock(productId, `checkout-${orderNumber}-${productId}`);
    if (!reservation.ok) return reservation;
  }

  const { error } = await supabase.from('marketplace_orders').insert({
    order_number: orderNumber,
    customer_name: 'Alex Morgan',
    status: 'processing',
    total_amount: Number(totalAmount.toFixed(2)),
  });

  if (error) {
    console.warn('Sandbox order was not persisted', { code: error.code });
    return { ok: false, message: 'Checkout could not be completed. Please try again.' };
  }

  return { ok: true };
}
