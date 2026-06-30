import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { getPaymentProvider } from '@/lib/providers/payment';
const PLAN_PRICES: Record<string, Record<string, { id: string; name: string; price_minor: number; currency: string }>> = {
  starter: {
    IN: { id: 'starter', name: 'Starter', price_minor: 199900, currency: 'INR' },
    US: { id: 'starter', name: 'Starter', price_minor: 2900, currency: 'USD' },
  },
  pro: {
    IN: { id: 'pro', name: 'Pro', price_minor: 499900, currency: 'INR' },
    US: { id: 'pro', name: 'Pro', price_minor: 7900, currency: 'USD' },
  },
  agency: {
    IN: { id: 'agency', name: 'Agency', price_minor: 1999900, currency: 'INR' },
    US: { id: 'agency', name: 'Agency', price_minor: 19900, currency: 'USD' },
  },
};

const CheckoutSchema = z.object({
  plan_id: z.enum(['starter', 'pro']),
  market: z.string().min(2).max(2).toUpperCase(),
});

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

  const { plan_id, market } = parsed.data;
  const marketPlans = PLAN_PRICES[plan_id];
  const plan = marketPlans?.[market] ?? marketPlans?.['US'];

  if (!plan) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Plan not found.' } }, { status: 404 });
  }

  const provider = getPaymentProvider(market);

  try {
    const session = await provider.checkout(plan, market);
    return NextResponse.json({ checkout_url: session.checkout_url, session_id: session.session_id });
  } catch (err) {
    return NextResponse.json(
      { error: { code: 'provider_error', message: err instanceof Error ? err.message : 'Payment provider error.' } },
      { status: 502 }
    );
  }
}
