import { createHmac } from 'crypto';
import {
  PLAN_DEFINITIONS,
  PAID_PLAN_IDS,
  UNLIMITED,
  getPlan,
  getPlanPrice,
  formatPrice,
} from '../lib/billing/plans';
import { evaluateProjectQuota, resolveEntitlement, quotaExceededMessage } from '../lib/billing/quota';
import { seatsRemaining } from '../lib/agency/members';
import {
  StripePaymentProvider,
  RazorpayPaymentProvider,
  WebhookSignatureError,
  ProviderConfigError,
  getWebhookProvider,
  verifyStripeSignature,
  verifyRazorpaySignature,
} from '../lib/providers/payment';

const STRIPE_SECRET = 'whsec_test_secret';
const RZP_SECRET = 'rzp_webhook_test_secret';

function stripeHeader(body: string, t = Math.floor(Date.now() / 1000), secret = STRIPE_SECRET) {
  const sig = createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
  return `t=${t},v1=${sig}`;
}
function razorpaySig(body: string, secret = RZP_SECRET) {
  return createHmac('sha256', secret).update(body).digest('hex');
}

const ENV_KEYS = [
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
] as const;
const savedEnv: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
  process.env.STRIPE_SECRET_KEY = 'sk_test_x';
  process.env.STRIPE_WEBHOOK_SECRET = STRIPE_SECRET;
  process.env.RAZORPAY_KEY_ID = 'rzp_test_id';
  process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret';
  process.env.RAZORPAY_WEBHOOK_SECRET = RZP_SECRET;
});
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
});

// ---------------------------------------------------------------------------
describe('plans', () => {
  it('stores every price as integer minor units', () => {
    for (const plan of Object.values(PLAN_DEFINITIONS)) {
      for (const price of Object.values(plan.prices)) {
        expect(Number.isInteger(price.price_minor)).toBe(true);
      }
    }
  });

  it('paid plans increase in price in both markets', () => {
    for (const market of ['IN', 'US']) {
      const prices = PAID_PLAN_IDS.map((id) => getPlanPrice(id, market).price_minor);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    }
  });

  it('falls back to USD for markets without a price list', () => {
    expect(getPlanPrice('pro', 'uk')).toEqual(PLAN_DEFINITIONS.pro.prices.US);
    expect(getPlanPrice('pro', 'IN').currency).toBe('INR');
  });

  it('treats unknown plan ids as Free', () => {
    expect(getPlan('enterprise').id).toBe('free');
    expect(getPlan(null).id).toBe('free');
  });

  it('only the Agency plan has member seats', () => {
    expect(PLAN_DEFINITIONS.agency.member_seats).toBeGreaterThan(0);
    expect(PLAN_DEFINITIONS.pro.member_seats).toBe(0);
  });

  it('formats INR prices for display', () => {
    expect(formatPrice({ price_minor: 199900, currency: 'INR' })).toBe('₹1,999');
    expect(formatPrice({ price_minor: 7900, currency: 'USD' })).toBe('$79');
  });
});

// ---------------------------------------------------------------------------
describe('project quota', () => {
  const now = new Date('2026-12-16T00:00:00Z');

  it('no subscription → Free, 3 active projects', () => {
    const e = resolveEntitlement(null, now);
    expect(e).toMatchObject({ plan: 'free', limit: 3, basis: 'active' });
  });

  it('active Starter → 10 per period from period_start', () => {
    const e = resolveEntitlement(
      { plan: 'starter', status: 'active', quota_projects: 10, period_start: '2026-12-01T00:00:00Z', period_end: '2027-01-01T00:00:00Z' },
      now
    );
    expect(e).toMatchObject({ plan: 'starter', limit: 10, basis: 'period', periodStart: '2026-12-01T00:00:00Z' });
  });

  it('expired subscription falls back to Free', () => {
    const e = resolveEntitlement(
      { plan: 'pro', status: 'active', quota_projects: -1, period_start: null, period_end: '2026-11-01T00:00:00Z' },
      now
    );
    expect(e.plan).toBe('free');
  });

  it('non-active subscription falls back to Free', () => {
    const e = resolveEntitlement(
      { plan: 'pro', status: 'past_due', quota_projects: -1, period_start: null, period_end: '2027-01-01T00:00:00Z' },
      now
    );
    expect(e.plan).toBe('free');
  });

  it('subscription quota override wins over the plan default', () => {
    const e = resolveEntitlement(
      { plan: 'starter', status: 'active', quota_projects: 25, period_start: null, period_end: null },
      now
    );
    expect(e.limit).toBe(25);
  });

  it('blocks at the limit and allows below it', () => {
    expect(evaluateProjectQuota('free', 3, 2, 'active').allowed).toBe(true);
    expect(evaluateProjectQuota('free', 3, 3, 'active').allowed).toBe(false);
    expect(evaluateProjectQuota('starter', 10, 10, 'period').allowed).toBe(false);
  });

  it('unlimited plans are always allowed', () => {
    expect(evaluateProjectQuota('pro', UNLIMITED, 10_000, 'period').allowed).toBe(true);
  });

  it('explains the limit in the plan voice', () => {
    expect(quotaExceededMessage(evaluateProjectQuota('free', 3, 3, 'active'))).toMatch(/Free plan allows 3 active projects/);
    expect(quotaExceededMessage(evaluateProjectQuota('starter', 10, 10, 'period'))).toMatch(/Starter plan allows 10 new projects/);
  });
});

describe('agency seats', () => {
  it('counts seats left on the Agency plan', () => {
    expect(seatsRemaining('agency', 0)).toBe(10);
    expect(seatsRemaining('agency', 10)).toBe(0);
    expect(seatsRemaining('agency', 12)).toBe(0);
  });
  it('non-agency orgs have no seats', () => {
    expect(seatsRemaining('pro', 0)).toBe(0);
    expect(seatsRemaining('free', 0)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
describe('Stripe webhook signature', () => {
  const body = JSON.stringify({ id: 'evt_1', type: 'ping', data: { object: {} } });

  it('accepts a valid signature', () => {
    expect(() => verifyStripeSignature(body, stripeHeader(body), STRIPE_SECRET)).not.toThrow();
  });

  it('rejects a tampered body', () => {
    const header = stripeHeader(body);
    expect(() => verifyStripeSignature(body + ' ', header, STRIPE_SECRET)).toThrow(WebhookSignatureError);
  });

  it('rejects a wrong secret', () => {
    expect(() => verifyStripeSignature(body, stripeHeader(body, undefined, 'other'), STRIPE_SECRET)).toThrow(WebhookSignatureError);
  });

  it('rejects an old timestamp (replay)', () => {
    const old = Math.floor(Date.now() / 1000) - 3600;
    expect(() => verifyStripeSignature(body, stripeHeader(body, old), STRIPE_SECRET)).toThrow(/tolerance/);
  });

  it('rejects a malformed header', () => {
    expect(() => verifyStripeSignature(body, 'garbage', STRIPE_SECRET)).toThrow(WebhookSignatureError);
  });

  it('accepts when any of several v1 signatures matches (secret rotation)', () => {
    const t = Math.floor(Date.now() / 1000);
    const good = stripeHeader(body, t).split(',')[1];
    expect(() => verifyStripeSignature(body, `t=${t},v1=deadbeef,${good}`, STRIPE_SECRET)).not.toThrow();
  });
});

describe('Razorpay webhook signature', () => {
  const body = '{"event":"order.paid"}';
  it('accepts a valid signature', () => {
    expect(() => verifyRazorpaySignature(body, razorpaySig(body), RZP_SECRET)).not.toThrow();
  });
  it('rejects a tampered body', () => {
    expect(() => verifyRazorpaySignature('{"event":"order.paid "}', razorpaySig(body), RZP_SECRET)).toThrow(WebhookSignatureError);
  });
  it('rejects an empty signature', () => {
    expect(() => verifyRazorpaySignature(body, '', RZP_SECRET)).toThrow(WebhookSignatureError);
  });
});

// ---------------------------------------------------------------------------
describe('Stripe webhook events', () => {
  const provider = new StripePaymentProvider();

  it('checkout.session.completed → activate with user, plan and subscription ref', async () => {
    const body = JSON.stringify({
      id: 'evt_cs',
      type: 'checkout.session.completed',
      data: { object: { client_reference_id: 'user-1', subscription: 'sub_123', metadata: { plan_id: 'pro', user_id: 'user-1' } } },
    });
    await expect(provider.handleWebhook(body, stripeHeader(body))).resolves.toMatchObject({
      eventId: 'evt_cs',
      action: 'activate',
      userId: 'user-1',
      planId: 'pro',
      paymentRef: 'sub_123',
    });
  });

  it('customer.subscription.updated reads the period from the subscription item', async () => {
    const body = JSON.stringify({
      id: 'evt_up',
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: 'sub_123',
          status: 'past_due',
          metadata: { user_id: 'user-1', plan_id: 'starter' },
          items: { data: [{ current_period_start: 1765843200, current_period_end: 1768521600 }] },
        },
      },
    });
    const r = await provider.handleWebhook(body, stripeHeader(body));
    expect(r).toMatchObject({ action: 'update', status: 'past_due', planId: 'starter', paymentRef: 'sub_123' });
    expect(r.periodEnd).toBe(new Date(1768521600 * 1000).toISOString());
  });

  it('customer.subscription.deleted → cancel', async () => {
    const body = JSON.stringify({ id: 'evt_del', type: 'customer.subscription.deleted', data: { object: { id: 'sub_123', status: 'canceled' } } });
    await expect(provider.handleWebhook(body, stripeHeader(body))).resolves.toMatchObject({ action: 'cancel', status: 'canceled' });
  });

  it('ignores a session with an unknown plan id', async () => {
    const body = JSON.stringify({
      id: 'evt_bad',
      type: 'checkout.session.completed',
      data: { object: { client_reference_id: 'u', subscription: 'sub_1', metadata: { plan_id: 'free' } } },
    });
    await expect(provider.handleWebhook(body, stripeHeader(body))).resolves.toMatchObject({ action: 'ignore' });
  });

  it('rejects an unsigned event before reading it', async () => {
    await expect(provider.handleWebhook('not json', 't=1,v1=abc')).rejects.toThrow(WebhookSignatureError);
  });

  it('fails closed when the webhook secret is missing', async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
    const body = '{}';
    await expect(provider.handleWebhook(body, stripeHeader(body))).rejects.toThrow(ProviderConfigError);
  });
});

describe('Razorpay webhook events', () => {
  const provider = new RazorpayPaymentProvider();

  it('order.paid → activate a 30-day period from the order notes', async () => {
    const body = JSON.stringify({
      event: 'order.paid',
      created_at: 1765843200,
      payload: { order: { entity: { id: 'order_1', notes: { user_id: 'user-2', plan_id: 'agency' } } } },
    });
    const r = await provider.handleWebhook(body, razorpaySig(body), 'evt_rzp_1');
    expect(r).toMatchObject({ eventId: 'evt_rzp_1', action: 'activate', userId: 'user-2', planId: 'agency', paymentRef: 'order_1' });
    expect(new Date(r.periodEnd!).getTime() - new Date(r.periodStart!).getTime()).toBe(30 * 24 * 3600 * 1000);
  });

  it('ignores other events', async () => {
    const body = JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: { id: 'pay_1' } } } });
    await expect(provider.handleWebhook(body, razorpaySig(body))).resolves.toMatchObject({ action: 'ignore' });
  });

  it('rejects a bad signature', async () => {
    await expect(provider.handleWebhook('{}', 'bad')).rejects.toThrow(WebhookSignatureError);
  });
});

describe('getWebhookProvider', () => {
  it('picks the provider from the signature header', () => {
    expect(getWebhookProvider(new Headers({ 'stripe-signature': 'x' }))?.provider.name).toBe('stripe');
    expect(getWebhookProvider(new Headers({ 'x-razorpay-signature': 'y' }))?.provider.name).toBe('razorpay');
    expect(getWebhookProvider(new Headers())).toBeNull();
  });
});

// ---------------------------------------------------------------------------
describe('checkout', () => {
  const ctx = { userId: 'user-1', email: 'a@example.com', successUrl: 'https://app/s', cancelUrl: 'https://app/c' };

  function mockFetch(status: number, json: unknown) {
    return jest.fn().mockResolvedValue({ ok: status < 300, status, json: async () => json }) as unknown as jest.Mock & typeof fetch;
  }

  it('Stripe creates a subscription Checkout Session with plan metadata', async () => {
    const f = mockFetch(200, { id: 'cs_1', url: 'https://checkout.stripe.com/c/cs_1' });
    const s = await new StripePaymentProvider(f).checkout({ id: 'pro', name: 'Pro', price_minor: 7900, currency: 'USD' }, 'US', ctx);
    expect(s).toEqual({ provider: 'stripe', session_id: 'cs_1', checkout_url: 'https://checkout.stripe.com/c/cs_1' });
    const [url, init] = (f as jest.Mock).mock.calls[0];
    expect(url).toBe('https://api.stripe.com/v1/checkout/sessions');
    const form = new URLSearchParams(init.body);
    expect(form.get('mode')).toBe('subscription');
    expect(form.get('line_items[0][price_data][unit_amount]')).toBe('7900');
    expect(form.get('subscription_data[metadata][plan_id]')).toBe('pro');
    expect(form.get('client_reference_id')).toBe('user-1');
  });

  it('Razorpay creates an order with user and plan notes', async () => {
    const f = mockFetch(200, { id: 'order_9', amount: 499900, currency: 'INR' });
    const s = await new RazorpayPaymentProvider(f).checkout({ id: 'pro', name: 'Pro', price_minor: 499900, currency: 'INR' }, 'IN', ctx);
    expect(s).toMatchObject({ provider: 'razorpay', session_id: 'order_9', razorpay_order: { key_id: 'rzp_test_id', amount: 499900 } });
    const [, init] = (f as jest.Mock).mock.calls[0];
    expect(JSON.parse(init.body).notes).toEqual({ user_id: 'user-1', plan_id: 'pro', market: 'IN' });
    expect(init.headers.Authorization).toMatch(/^Basic /);
  });

  it('surfaces gateway errors', async () => {
    const f = mockFetch(400, { error: { message: 'Invalid currency' } });
    await expect(
      new StripePaymentProvider(f).checkout({ id: 'pro', name: 'Pro', price_minor: 1, currency: 'XXX' }, 'US', ctx)
    ).rejects.toThrow(/Invalid currency/);
  });

  it('fails closed without keys', async () => {
    delete process.env.RAZORPAY_KEY_ID;
    await expect(
      new RazorpayPaymentProvider(mockFetch(200, {})).checkout({ id: 'pro', name: 'Pro', price_minor: 1, currency: 'INR' }, 'IN', ctx)
    ).rejects.toThrow(ProviderConfigError);
  });
});
