// PaymentProvider interface + Stripe (global) and Razorpay (IN) adapters.
// The concrete provider is selected by market_code in getPaymentProvider(); routes never pick one.
// Both adapters use the gateways' REST APIs directly (no SDK) and verify webhook signatures
// with HMAC-SHA256 over the raw request body before any event is trusted.

import { createHmac, timingSafeEqual } from 'crypto';
import { PLAN_DEFINITIONS, isPaidPlanId, type PaidPlanId } from '@/lib/billing/plans';

// ---------------------------------------------------------------------------
// Back-compat plan export (used by PricingCards and older tests)
// ---------------------------------------------------------------------------
export type PlanId = PaidPlanId;

export interface Plan {
  id: PlanId;
  name: string;
  priceINR: number;
  priceUSD: number;
  features: string[];
}

export const PLANS: Record<PlanId, Plan> = Object.fromEntries(
  (['starter', 'pro', 'agency'] as const).map((id) => {
    const p = PLAN_DEFINITIONS[id];
    return [id, { id, name: p.name, priceINR: p.prices.IN.price_minor, priceUSD: p.prices.US.price_minor, features: p.features }];
  })
) as Record<PlanId, Plan>;

// ---------------------------------------------------------------------------
// Interface
// ---------------------------------------------------------------------------
export interface CheckoutPlan {
  id: string;
  name: string;
  price_minor: number;
  currency: string;
}

export interface CheckoutContext {
  userId: string;
  email?: string | null;
  successUrl: string;
  cancelUrl: string;
}

export type PaymentSession =
  | { provider: 'stripe'; session_id: string; checkout_url: string }
  | {
      provider: 'razorpay';
      session_id: string;
      razorpay_order: { order_id: string; key_id: string; amount: number; currency: string; plan_id: string };
    };

/** Normalised outcome of a verified webhook event. */
export interface WebhookResult {
  eventId: string;
  action: 'activate' | 'update' | 'cancel' | 'ignore';
  userId?: string;
  planId?: PaidPlanId;
  status?: 'active' | 'past_due' | 'canceled';
  periodStart?: string;
  periodEnd?: string;
  /** Gateway reference that identifies the subscription row (Stripe subscription id / Razorpay order id). */
  paymentRef?: string;
}

export class WebhookSignatureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WebhookSignatureError';
  }
}

export class ProviderConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProviderConfigError';
  }
}

export interface PaymentProvider {
  readonly name: 'stripe' | 'razorpay';
  checkout(plan: CheckoutPlan, market: string, ctx?: CheckoutContext): Promise<PaymentSession>;
  /** Verifies the signature (throws WebhookSignatureError) and maps the event. */
  handleWebhook(rawBody: string, signature: string, eventIdHeader?: string | null): Promise<WebhookResult>;
}

type FetchLike = typeof fetch;

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new ProviderConfigError(`${name} is not set`);
  return v;
}

function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

function toIso(unixSeconds: unknown): string | undefined {
  return typeof unixSeconds === 'number' ? new Date(unixSeconds * 1000).toISOString() : undefined;
}

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Stripe
// ---------------------------------------------------------------------------
export const STRIPE_SIGNATURE_TOLERANCE_SECONDS = 300;

/** Verify a `Stripe-Signature` header (t=…,v1=…) against the raw body. */
export function verifyStripeSignature(
  rawBody: string,
  header: string,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
  toleranceSeconds: number = STRIPE_SIGNATURE_TOLERANCE_SECONDS
): void {
  const parts = header.split(',').map((p) => p.trim().split('='));
  const timestamp = Number(parts.find(([k]) => k === 't')?.[1]);
  const signatures = parts.filter(([k]) => k === 'v1').map(([, v]) => v ?? '');
  if (!Number.isFinite(timestamp) || signatures.length === 0) {
    throw new WebhookSignatureError('Malformed Stripe-Signature header');
  }
  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    throw new WebhookSignatureError('Stripe webhook timestamp outside tolerance');
  }
  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`, 'utf8').digest('hex');
  if (!signatures.some((s) => safeEqualHex(s, expected))) {
    throw new WebhookSignatureError('Stripe signature mismatch');
  }
}

interface StripeSubscriptionObject {
  id: string;
  status: string;
  metadata?: Record<string, string>;
  current_period_start?: number;
  current_period_end?: number;
  items?: { data?: { current_period_start?: number; current_period_end?: number }[] };
}

function mapStripeStatus(s: string): WebhookResult['status'] {
  if (s === 'active' || s === 'trialing') return 'active';
  if (s === 'past_due' || s === 'unpaid' || s === 'incomplete') return 'past_due';
  return 'canceled';
}

export class StripePaymentProvider implements PaymentProvider {
  readonly name = 'stripe' as const;
  constructor(private readonly fetchImpl: FetchLike = fetch) {}

  async checkout(plan: CheckoutPlan, market: string, ctx?: CheckoutContext): Promise<PaymentSession> {
    const key = requireEnv('STRIPE_SECRET_KEY');
    if (!ctx) throw new ProviderConfigError('Checkout context (user, return URLs) is required');

    const form = new URLSearchParams({
      mode: 'subscription',
      success_url: ctx.successUrl,
      cancel_url: ctx.cancelUrl,
      client_reference_id: ctx.userId,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': plan.currency.toLowerCase(),
      'line_items[0][price_data][unit_amount]': String(plan.price_minor),
      'line_items[0][price_data][recurring][interval]': 'month',
      'line_items[0][price_data][product_data][name]': `${plan.name} plan`,
      'metadata[user_id]': ctx.userId,
      'metadata[plan_id]': plan.id,
      'metadata[market]': market,
      // Copied onto the subscription so later subscription events carry the user and plan.
      'subscription_data[metadata][user_id]': ctx.userId,
      'subscription_data[metadata][plan_id]': plan.id,
    });
    if (ctx.email) form.set('customer_email', ctx.email);

    const res = await this.fetchImpl('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    const json = (await res.json()) as { id?: string; url?: string; error?: { message?: string } };
    if (!res.ok || !json.id || !json.url) {
      throw new Error(`Stripe checkout failed: ${json.error?.message ?? res.status}`);
    }
    return { provider: 'stripe', session_id: json.id, checkout_url: json.url };
  }

  async handleWebhook(rawBody: string, signature: string): Promise<WebhookResult> {
    verifyStripeSignature(rawBody, signature, requireEnv('STRIPE_WEBHOOK_SECRET'));
    const event = JSON.parse(rawBody) as { id: string; type: string; data: { object: Record<string, unknown> } };
    const obj = event.data?.object ?? {};

    if (event.type === 'checkout.session.completed') {
      const meta = (obj.metadata ?? {}) as Record<string, string>;
      const planId = meta.plan_id;
      const userId = (obj.client_reference_id as string | undefined) ?? meta.user_id;
      if (!isPaidPlanId(planId) || !userId || typeof obj.subscription !== 'string') {
        return { eventId: event.id, action: 'ignore' };
      }
      return { eventId: event.id, action: 'activate', userId, planId, status: 'active', paymentRef: obj.subscription };
    }

    if (
      event.type === 'customer.subscription.created' ||
      event.type === 'customer.subscription.updated' ||
      event.type === 'customer.subscription.deleted'
    ) {
      const sub = obj as unknown as StripeSubscriptionObject;
      const item = sub.items?.data?.[0];
      const planId = sub.metadata?.plan_id;
      const status = event.type === 'customer.subscription.deleted' ? 'canceled' : mapStripeStatus(sub.status);
      return {
        eventId: event.id,
        action: status === 'canceled' ? 'cancel' : 'update',
        userId: sub.metadata?.user_id,
        planId: isPaidPlanId(planId) ? planId : undefined,
        status,
        // Newer Stripe API versions report the period on the subscription item.
        periodStart: toIso(item?.current_period_start ?? sub.current_period_start),
        periodEnd: toIso(item?.current_period_end ?? sub.current_period_end),
        paymentRef: sub.id,
      };
    }

    return { eventId: event.id, action: 'ignore' };
  }
}

// ---------------------------------------------------------------------------
// Razorpay
// ---------------------------------------------------------------------------

/** Verify an `X-Razorpay-Signature` header: hex HMAC-SHA256 of the raw body with the webhook secret. */
export function verifyRazorpaySignature(rawBody: string, signature: string, secret: string): void {
  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  if (!signature || !safeEqualHex(signature, expected)) {
    throw new WebhookSignatureError('Razorpay signature mismatch');
  }
}

/**
 * Razorpay uses the Orders API: each paid order buys one 30-day period of the plan.
 * (Razorpay Subscriptions need plans pre-created in the dashboard; see PR notes.)
 */
export class RazorpayPaymentProvider implements PaymentProvider {
  readonly name = 'razorpay' as const;
  constructor(private readonly fetchImpl: FetchLike = fetch) {}

  async checkout(plan: CheckoutPlan, market: string, ctx?: CheckoutContext): Promise<PaymentSession> {
    const keyId = requireEnv('RAZORPAY_KEY_ID');
    const keySecret = requireEnv('RAZORPAY_KEY_SECRET');
    if (!ctx) throw new ProviderConfigError('Checkout context (user) is required');

    const res = await this.fetchImpl('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: plan.price_minor,
        currency: plan.currency,
        receipt: `${plan.id}-${Date.now()}`.slice(0, 40),
        notes: { user_id: ctx.userId, plan_id: plan.id, market },
      }),
    });
    const json = (await res.json()) as { id?: string; amount?: number; currency?: string; error?: { description?: string } };
    if (!res.ok || !json.id) {
      throw new Error(`Razorpay order failed: ${json.error?.description ?? res.status}`);
    }
    return {
      provider: 'razorpay',
      session_id: json.id,
      razorpay_order: {
        order_id: json.id,
        key_id: keyId,
        amount: json.amount ?? plan.price_minor,
        currency: json.currency ?? plan.currency,
        plan_id: plan.id,
      },
    };
  }

  async handleWebhook(rawBody: string, signature: string, eventIdHeader?: string | null): Promise<WebhookResult> {
    verifyRazorpaySignature(rawBody, signature, requireEnv('RAZORPAY_WEBHOOK_SECRET'));
    const event = JSON.parse(rawBody) as {
      event: string;
      created_at?: number;
      payload?: { order?: { entity?: { id: string; notes?: Record<string, string> } }; payment?: { entity?: { id: string; order_id?: string } } };
    };
    const order = event.payload?.order?.entity;
    const eventId = eventIdHeader || `${event.event}:${order?.id ?? event.payload?.payment?.entity?.id ?? 'unknown'}`;

    if (event.event !== 'order.paid' || !order) return { eventId, action: 'ignore' };

    const planId = order.notes?.plan_id;
    const userId = order.notes?.user_id;
    if (!isPaidPlanId(planId) || !userId) return { eventId, action: 'ignore' };

    const start = typeof event.created_at === 'number' ? event.created_at * 1000 : Date.now();
    return {
      eventId,
      action: 'activate',
      userId,
      planId,
      status: 'active',
      periodStart: new Date(start).toISOString(),
      periodEnd: new Date(start + MONTH_MS).toISOString(),
      paymentRef: order.id,
    };
  }
}

// ---------------------------------------------------------------------------
// Selection by market_code
// ---------------------------------------------------------------------------
export function getPaymentProvider(marketCode: string, fetchImpl?: FetchLike): PaymentProvider {
  if (marketCode.toUpperCase() === 'IN') return new RazorpayPaymentProvider(fetchImpl);
  return new StripePaymentProvider(fetchImpl);
}

/** Provider that signed a webhook, from its headers. */
export function getWebhookProvider(headers: Headers, fetchImpl?: FetchLike): { provider: PaymentProvider; signature: string } | null {
  const stripe = headers.get('stripe-signature');
  if (stripe) return { provider: new StripePaymentProvider(fetchImpl), signature: stripe };
  const razorpay = headers.get('x-razorpay-signature');
  if (razorpay) return { provider: new RazorpayPaymentProvider(fetchImpl), signature: razorpay };
  return null;
}
