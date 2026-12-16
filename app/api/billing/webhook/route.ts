import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getWebhookProvider, WebhookSignatureError, ProviderConfigError } from '@/lib/providers/payment';
import { applyWebhookResult } from '@/lib/billing/subscriptions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST /api/billing/webhook
// Public endpoint (exempted from auth in middleware). Trust comes only from the gateway signature:
// Stripe sends Stripe-Signature, Razorpay sends X-Razorpay-Signature. Nothing is read from the
// body until the signature over the raw bytes has been verified.
export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  const match = getWebhookProvider(req.headers);
  if (!match) {
    return NextResponse.json({ error: { code: 'bad_request', message: 'Missing signature header.' } }, { status: 400 });
  }
  const { provider, signature } = match;

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('[billing/webhook] SUPABASE_SERVICE_ROLE_KEY is not set');
    return NextResponse.json({ error: { code: 'server_error', message: 'Billing is not configured.' } }, { status: 500 });
  }

  let result;
  try {
    result = await provider.handleWebhook(rawBody, signature, req.headers.get('x-razorpay-event-id'));
  } catch (err) {
    if (err instanceof WebhookSignatureError) {
      return NextResponse.json({ error: { code: 'invalid_signature', message: 'Invalid signature.' } }, { status: 400 });
    }
    if (err instanceof ProviderConfigError) {
      console.error('[billing/webhook]', err.message);
      return NextResponse.json({ error: { code: 'server_error', message: 'Billing is not configured.' } }, { status: 500 });
    }
    return NextResponse.json({ error: { code: 'bad_request', message: 'Malformed event.' } }, { status: 400 });
  }

  try {
    const marketCode = provider.name === 'razorpay' ? 'IN' : 'US';
    const outcome = await applyWebhookResult(supabaseAdmin, provider.name, result, marketCode);
    return NextResponse.json({ received: true, outcome });
  } catch (err) {
    // 500 makes the gateway retry later; the event id is only logged after a successful apply.
    console.error('[billing/webhook]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: { code: 'server_error', message: 'Could not apply event.' } }, { status: 500 });
  }
}
