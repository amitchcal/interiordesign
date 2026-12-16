// Single source of truth for plans, prices and quotas.
// Prices are integer minor units (paise / cents) per CLAUDE.md rule 5.
// A market without its own price list falls back to the US (USD) list.

export type PlanId = 'free' | 'starter' | 'pro' | 'agency';
export type PaidPlanId = Exclude<PlanId, 'free'>;

export const UNLIMITED = -1;

export interface PlanPrice {
  price_minor: number;
  currency: string;
}

export interface PlanDefinition {
  id: PlanId;
  name: string;
  /** Projects allowed: free = active projects; paid = new projects per billing period. -1 = unlimited. */
  quota_projects: number;
  /** Team members an org owner may add (excluding the owner). 0 = no agency hub invites. */
  member_seats: number;
  features: string[];
  prices: Record<string, PlanPrice>;
}

export const PLAN_DEFINITIONS: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free',
    quota_projects: 3,
    member_seats: 0,
    features: ['3 active projects', 'Concept + BOQ + Proposal', 'DOCX + XLSX export'],
    prices: {
      IN: { price_minor: 0, currency: 'INR' },
      US: { price_minor: 0, currency: 'USD' },
    },
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    quota_projects: 10,
    member_seats: 0,
    features: ['10 projects/month', 'Concept + BOQ + Proposal', 'DOCX + XLSX export', 'Email support'],
    prices: {
      IN: { price_minor: 199900, currency: 'INR' },
      US: { price_minor: 2900, currency: 'USD' },
    },
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    quota_projects: UNLIMITED,
    member_seats: 0,
    features: ['Unlimited projects', 'All Starter features', 'Designer DNA', 'AI renders', 'Priority support'],
    prices: {
      IN: { price_minor: 499900, currency: 'INR' },
      US: { price_minor: 7900, currency: 'USD' },
    },
  },
  agency: {
    id: 'agency',
    name: 'Agency',
    quota_projects: UNLIMITED,
    member_seats: 10,
    features: ['Everything in Pro', 'Agency hub: team collaboration', 'Org management (up to 10 members)', 'Dedicated support'],
    prices: {
      IN: { price_minor: 1999900, currency: 'INR' },
      US: { price_minor: 19900, currency: 'USD' },
    },
  },
};

export const PAID_PLAN_IDS: PaidPlanId[] = ['starter', 'pro', 'agency'];

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === 'string' && value in PLAN_DEFINITIONS;
}

export function isPaidPlanId(value: unknown): value is PaidPlanId {
  return isPlanId(value) && value !== 'free';
}

/** Plan definition for an id, falling back to Free for unknown/legacy values. */
export function getPlan(planId: string | null | undefined): PlanDefinition {
  return isPlanId(planId) ? PLAN_DEFINITIONS[planId] : PLAN_DEFINITIONS.free;
}

/** Price for a plan in a market; markets without their own price list use USD. */
export function getPlanPrice(planId: PlanId, marketCode: string): PlanPrice {
  const plan = PLAN_DEFINITIONS[planId];
  return plan.prices[marketCode.toUpperCase()] ?? plan.prices.US;
}

/** Format minor units for display, e.g. 199900 INR → "₹1,999". */
export function formatPrice(price: PlanPrice): string {
  const locale = price.currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: price.currency,
    maximumFractionDigits: 0,
  }).format(price.price_minor / 100);
}
