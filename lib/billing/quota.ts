// Project quota enforcement, driven by the owner's active subscription.
// Pure decision logic lives in evaluateProjectQuota() so it can be unit-tested;
// checkProjectQuota() does the database reads.

import type { SupabaseClient } from '@supabase/supabase-js';
import { getPlan, UNLIMITED, type PlanId } from '@/lib/billing/plans';

export interface ActiveSubscription {
  plan: string;
  status: string;
  quota_projects: number | null;
  period_start: string | null;
  period_end: string | null;
}

export interface QuotaDecision {
  allowed: boolean;
  plan: PlanId;
  limit: number; // -1 = unlimited
  used: number;
  /** 'active' = non-archived projects (Free); 'period' = created this billing period (paid). */
  basis: 'active' | 'period';
}

/** Resolve the effective plan and limit; an expired or inactive subscription counts as Free. */
export function resolveEntitlement(sub: ActiveSubscription | null, now: Date = new Date()) {
  const usable =
    sub !== null &&
    sub.status === 'active' &&
    (sub.period_end === null || new Date(sub.period_end).getTime() > now.getTime());
  const plan = getPlan(usable ? sub.plan : 'free');
  // The subscription row may carry an override (e.g. a negotiated quota); otherwise use the plan default.
  const limit = usable && typeof sub.quota_projects === 'number' ? sub.quota_projects : plan.quota_projects;
  return {
    plan: plan.id,
    limit,
    basis: plan.id === 'free' ? ('active' as const) : ('period' as const),
    periodStart: usable ? sub.period_start : null,
  };
}

export function evaluateProjectQuota(plan: PlanId, limit: number, used: number, basis: 'active' | 'period'): QuotaDecision {
  const allowed = limit === UNLIMITED || used < limit;
  return { allowed, plan, limit, used, basis };
}

export function quotaExceededMessage(d: QuotaDecision): string {
  if (d.basis === 'active') {
    return `The Free plan allows ${d.limit} active projects. Archive a project or upgrade to create more.`;
  }
  return `Your ${getPlan(d.plan).name} plan allows ${d.limit} new projects per billing period. Upgrade to create more.`;
}

/**
 * Check whether `billingOwnerId` may create one more project.
 * Pass an admin (service-role) client: an org member must be able to read the org owner's subscription.
 * `orgId` scopes the count to the organisation's projects.
 */
export async function checkProjectQuota(
  admin: SupabaseClient,
  billingOwnerId: string,
  orgId: string | null,
  now: Date = new Date()
): Promise<QuotaDecision> {
  const { data: sub, error } = await admin
    .from('subscriptions')
    .select('plan, status, quota_projects, period_start, period_end')
    .eq('owner_id', billingOwnerId)
    .eq('status', 'active')
    .order('period_end', { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`quota lookup failed: ${error.message}`);

  const ent = resolveEntitlement((sub as ActiveSubscription | null) ?? null, now);
  if (ent.limit === UNLIMITED) return evaluateProjectQuota(ent.plan, ent.limit, 0, ent.basis);

  let query = admin.from('projects').select('id', { count: 'exact', head: true });
  query = orgId ? query.eq('org_id', orgId) : query.eq('user_id', billingOwnerId).is('org_id', null);
  if (ent.basis === 'active') {
    query = query.neq('status', 'archived');
  } else if (ent.periodStart) {
    query = query.gte('created_at', ent.periodStart);
  }

  const { count, error: countError } = await query;
  if (countError) throw new Error(`quota count failed: ${countError.message}`);

  return evaluateProjectQuota(ent.plan, ent.limit, count ?? 0, ent.basis);
}
