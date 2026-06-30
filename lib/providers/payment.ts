export type PlanId = 'starter' | 'pro' | 'agency';

export interface Plan {
  id: PlanId;
  name: string;
  priceINR: number;
  priceUSD: number;
  price_minor: number;
  currency: string;
  features: string[];
}

export const PLANS: Record<PlanId, Plan> = {
  starter: {
    id: 'starter',
    name: 'Starter',
    priceINR: 299900,
    priceUSD: 2900,
    price_minor: 299900,
    currency: 'INR',
    features: ['5 projects/month', 'BOQ generation', 'PDF proposals', 'Email support'],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    priceINR: 799900,
    priceUSD: 7900,
    price_minor: 799900,
    currency: 'INR',
    features: ['Unlimited projects', 'AI renders (10/mo)', 'Designer DNA profiles', 'Priority support'],
  },
  agency: {
    id: 'agency',
    name: 'Agency',
    priceINR: 1999900,
    priceUSD: 19900,
    price_minor: 1999900,
    currency: 'INR',
    features: ['Everything in Pro', 'Team collaboration', 'Org management', 'Dedicated support'],
  },
};

export interface PaymentSession {
  checkout_url: string;
  session_id: string;
}

export interface WebhookResult {
  userId?: string;
  planId: string;
  status: string;
  renewalDate?: string;
  paymentRef?: string;
}

export interface CheckoutPlan {
  id: string;
  name: string;
  price_minor: number;
  currency: string;
}

export interface PaymentProvider {
  readonly name: string;
  checkout(plan: CheckoutPlan, market: string): Promise<PaymentSession>;
  handleWebhook(rawBody: string, signature: string): Promise<WebhookResult>;
}

class StripePaymentProvider implements PaymentProvider {
  readonly name = 'stripe';
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async checkout(_plan: CheckoutPlan, _market: string): Promise<PaymentSession> {
    throw new Error('Stripe provider not yet configured');
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async handleWebhook(_rawBody: string, _signature: string): Promise<WebhookResult> {
    throw new Error('Stripe webhook not yet configured');
  }
}

class RazorpayPaymentProvider implements PaymentProvider {
  readonly name = 'razorpay';
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async checkout(_plan: CheckoutPlan, _market: string): Promise<PaymentSession> {
    throw new Error('Razorpay provider not yet configured');
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async handleWebhook(_rawBody: string, _signature: string): Promise<WebhookResult> {
    throw new Error('Razorpay webhook not yet configured');
  }
}

export function getPaymentProvider(marketCode: string): PaymentProvider {
  if (marketCode === 'IN') return new RazorpayPaymentProvider();
  return new StripePaymentProvider();
}
