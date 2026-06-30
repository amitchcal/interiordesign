import { PLANS, getPaymentProvider } from '../lib/providers/payment';
import type { PlanId } from '../lib/providers/payment';

describe('PLANS', () => {
  const planIds: PlanId[] = ['starter', 'pro', 'agency'];

  it('has exactly 3 plans', () => {
    expect(Object.keys(PLANS).length).toBe(3);
  });

  it.each(planIds)('%s plan has required fields', (planId) => {
    const plan = PLANS[planId];
    expect(plan.id).toBe(planId);
    expect(typeof plan.name).toBe('string');
    expect(plan.name.length).toBeGreaterThan(0);
    expect(typeof plan.priceINR).toBe('number');
    expect(typeof plan.priceUSD).toBe('number');
    expect(plan.priceINR).toBeGreaterThan(0);
    expect(plan.priceUSD).toBeGreaterThan(0);
    expect(Array.isArray(plan.features)).toBe(true);
    expect(plan.features.length).toBeGreaterThan(0);
  });

  it('prices increase from starter → pro → agency (INR)', () => {
    expect(PLANS.starter.priceINR).toBeLessThan(PLANS.pro.priceINR);
    expect(PLANS.pro.priceINR).toBeLessThan(PLANS.agency.priceINR);
  });

  it('prices increase from starter → pro → agency (USD)', () => {
    expect(PLANS.starter.priceUSD).toBeLessThan(PLANS.pro.priceUSD);
    expect(PLANS.pro.priceUSD).toBeLessThan(PLANS.agency.priceUSD);
  });

  it('agency plan features mention team or org', () => {
    const features = PLANS.agency.features.join(' ').toLowerCase();
    expect(features).toMatch(/team|org/);
  });
});

describe('getPaymentProvider', () => {
  it('returns razorpay provider for IN market', () => {
    const provider = getPaymentProvider('IN');
    expect(provider.name).toBe('razorpay');
  });

  it('returns stripe provider for US market', () => {
    const provider = getPaymentProvider('US');
    expect(provider.name).toBe('stripe');
  });

  it('returns stripe provider for UK market', () => {
    const provider = getPaymentProvider('UK');
    expect(provider.name).toBe('stripe');
  });

  it('razorpay checkout throws config error (not yet configured)', async () => {
    const provider = getPaymentProvider('IN');
    await expect(provider.checkout({ id: 'starter', name: 'Starter', price_minor: 199900, currency: 'INR' }, 'IN'))
      .rejects.toThrow();
  });

  it('stripe checkout throws config error (not yet configured)', async () => {
    const provider = getPaymentProvider('US');
    await expect(provider.checkout({ id: 'starter', name: 'Starter', price_minor: 2900, currency: 'USD' }, 'US'))
      .rejects.toThrow();
  });

  it('razorpay handleWebhook throws config error', async () => {
    const provider = getPaymentProvider('IN');
    await expect(provider.handleWebhook('{}', 'sig')).rejects.toThrow();
  });

  it('stripe handleWebhook throws config error', async () => {
    const provider = getPaymentProvider('US');
    await expect(provider.handleWebhook('{}', 'sig')).rejects.toThrow();
  });
});
