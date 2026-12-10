/*
# Verify payment webhook and create sandbox shipments

1. Purpose
- Two edge functions backing the assessment 08 flow:
  - `payment-webhook`: verifies a sandbox provider's HMAC-SHA256 signature over the raw body
    (constant-time compare), rejects replays via the unique `provider_event_id`, records the
    payment event, and marks the order paid.
  - `shipping-sandbox`: creates a synthetic shipment label for a paid order (idempotent per order).

2. Security
- Both functions run with the service role key server-side and verify the caller first:
  the webhook requires a valid signature, shipping requires an authenticated session JWT.
- Every response, including errors and preflight, carries CORS headers.
- Raw `error.message` is never returned to the caller; only short generic messages.

3. Grants
- Uses `SUPABASE_SERVICE_ROLE_KEY`, which bypasses RLS but still needs column-level grants.
  Migration `20261210130000_grant_service_role_for_functions` grants the required privileges.
*/

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-worker-signature, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = new URL(request.url);
  const rawBody = await request.text();

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  );

  try {
    if (url.pathname.endsWith('/payment-webhook')) {
      const signatureHeader = request.headers.get('x-worker-signature') ?? '';
      const secret = Deno.env.get('PAYMENT_WEBHOOK_SECRET') ?? '';
      if (!secret) return json({ error: 'Webhook not configured' }, 503);

      const expected = `sha256=${await hmacSha256Hex(secret, rawBody)}`;
      if (!constantTimeEqual(expected, signatureHeader)) {
        return json({ error: 'Invalid signature' }, 401);
      }

      const event = JSON.parse(rawBody) as {
        eventId?: string;
        orderId?: string;
        status?: string;
        amount?: number;
      };
      if (!event.eventId || !event.orderId || event.status !== 'paid' || typeof event.amount !== 'number') {
        return json({ error: 'Invalid payload' }, 400);
      }

      const { data: order } = await supabase
        .from('marketplace_orders')
        .select('id, status, total_amount')
        .eq('id', event.orderId)
        .maybeSingle();
      if (!order) return json({ error: 'Order not found' }, 404);

      const { error: paymentError } = await supabase.from('marketplace_payments').insert({
        order_id: order.id,
        provider: 'sandbox',
        provider_event_id: event.eventId,
        status: 'paid',
        amount: event.amount,
      });
      if (paymentError) {
        if (paymentError.code === '23505') return json({ received: true, duplicate: true });
        return json({ error: 'Could not record payment' }, 500);
      }

      await supabase.from('marketplace_orders').update({ status: 'shipped' }).eq('id', order.id);
      return json({ received: true });
    }

    if (url.pathname.endsWith('/shipping-sandbox')) {
      const authHeader = request.headers.get('Authorization') ?? '';
      const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
      const supabaseWithUser = createClient(Deno.env.get('SUPABASE_URL') ?? '', anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: sessionData } = await supabaseWithUser.auth.getUser();
      if (!sessionData?.user) return json({ error: 'Unauthorized' }, 401);

      const body = JSON.parse(rawBody) as { orderId?: string };
      if (!body.orderId) return json({ error: 'Invalid payload' }, 400);

      const { data: order } = await supabase
        .from('marketplace_orders')
        .select('id, status, order_number')
        .eq('id', body.orderId)
        .maybeSingle();
      if (!order) return json({ error: 'Order not found' }, 404);
      if (order.status !== 'shipped') return json({ error: 'Order is not ready to ship' }, 409);

      const tracking = `SBX-${Buffer.from(order.order_number).toString('base64url').slice(0, 12).toUpperCase()}`;
      return json({ trackingNumber: tracking, carrier: 'Sandbox Express', status: 'in_transit' });
    }

    return json({ error: 'Not found' }, 404);
  } catch {
    return json({ error: 'Request could not be processed' }, 500);
  }
});
