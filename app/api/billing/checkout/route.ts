import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { getPaymentProvider, ProviderConfigError } from '@/lib/providers/payment';
import { PAID_PLAN_IDS, PLAN_DEFINITIONS, getPlanPrice } from '@/lib/billing/plans';

const CheckoutSchema = z.object({
  plan_id: z.enum(PAID_PLAN_IDS as [string, ...string[]]),
  market: z
    .string()
    .length(2)
    .transform((s) => s.toUpperCase()),
});

function appUrl(request: NextRequest): string {
  return (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/$/, '');
}

// POST /api/billing/checkout — { plan_id, market } → Stripe redirect URL or Razorpay order.
export async function POST(request: NextRequest) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = CheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Invalid request.', fields: parsed.error.flatten().fieldErrors } },
      { status: 422 }
    );
  }

  const planId = parsed.data.plan_id as (typeof PAID_PLAN_IDS)[number];
  const { market } = parsed.data;
  const price = getPlanPrice(planId, market);
  const provider = getPaymentProvider(market);
  const base = appUrl(request);

  try {
    const session = await provider.checkout(
      { id: planId, name: PLAN_DEFINITIONS[planId].name, ...price },
      market,
      {
        userId: user.id,
        email: user.email,
        successUrl: `${base}/billing/success?plan=${planId}`,
        cancelUrl: `${base}/billing`,
      }
    );
    return NextResponse.json(session);
  } catch (err) {
    if (err instanceof ProviderConfigError) console.error('[billing/checkout]', err.message);
    return NextResponse.json(
      { error: { code: 'provider_error', message: 'We could not start checkout. Please try again shortly.' } },
      { status: 502 }
    );
  }
}
