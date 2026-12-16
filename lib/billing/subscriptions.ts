// Applies a verified, normalised webhook event to the subscriptions table.
// Must be called with the service-role client: webhooks carry no user session.

import type { SupabaseClient } from '@supabase/supabase-js';
import { getPlan } from '@/lib/billing/plans';
import type { WebhookResult } from '@/lib/providers/payment';

export type ApplyOutcome = 'applied' | 'duplicate' | 'ignored';

async function mirrorOrgPlan(admin: SupabaseClient, ownerId: string) {
  // Organisations owned by this user take the plan of the owner's latest active subscription.
  const { data } = await admin
    .from('subscriptions')
    .select('plan')
    .eq('owner_id', ownerId)
    .eq('status', 'active')
    .order('period_end', { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  const plan = (data as { plan?: string } | null)?.plan ?? 'free';
  const { error } = await admin.from('organizations').update({ plan }).eq('owner_id', ownerId);
  if (error) throw new Error(`org plan mirror failed: ${error.message}`);
}

export async function applyWebhookResult(
  admin: SupabaseClient,
  providerName: 'stripe' | 'razorpay',
  result: WebhookResult,
  marketCode: string
): Promise<ApplyOutcome> {
  // Idempotency: gateways retry deliveries; a processed event id is skipped.
  const { data: seen, error: seenError } = await admin
    .from('billing_events')
    .select('event_id')
    .eq('event_id', result.eventId)
    .maybeSingle();
  if (seenError) throw new Error(`event lookup failed: ${seenError.message}`);
  if (seen) return 'duplicate';

  let ownerId: string | undefined = result.userId;

  if (result.action !== 'ignore' && result.paymentRef) {
    const now = new Date().toISOString();

    if (result.userId && result.planId) {
      // Full row known: insert or update by gateway reference.
      const row: Record<string, unknown> = {
        owner_id: result.userId,
        plan: result.planId,
        provider: providerName,
        status: result.status ?? 'active',
        quota_projects: getPlan(result.planId).quota_projects,
        payment_gateway: providerName,
        payment_gateway_ref: result.paymentRef,
        market_id: marketCode,
        updated_at: now,
      };
      if (result.periodStart) row.period_start = result.periodStart;
      if (result.periodEnd) row.period_end = result.periodEnd;
      const { error } = await admin.from('subscriptions').upsert(row, { onConflict: 'payment_gateway_ref' });
      if (error) throw new Error(`subscription upsert failed: ${error.message}`);
    } else {
      // Status-only change for a subscription we already hold.
      const patch: Record<string, unknown> = { updated_at: now };
      if (result.status) patch.status = result.status;
      if (result.periodStart) patch.period_start = result.periodStart;
      if (result.periodEnd) patch.period_end = result.periodEnd;
      const { data, error } = await admin
        .from('subscriptions')
        .update(patch)
        .eq('payment_gateway_ref', result.paymentRef)
        .select('owner_id')
        .maybeSingle();
      if (error) throw new Error(`subscription update failed: ${error.message}`);
      ownerId = (data as { owner_id?: string } | null)?.owner_id;
    }

    // A newly activated plan replaces any other active subscription of the same owner.
    if (result.action === 'activate' && result.userId) {
      const { error } = await admin
        .from('subscriptions')
        .update({ status: 'replaced', updated_at: now })
        .eq('owner_id', result.userId)
        .eq('status', 'active')
        .or(`payment_gateway_ref.is.null,payment_gateway_ref.neq.${result.paymentRef}`);
      if (error) throw new Error(`subscription replace failed: ${error.message}`);
    }

    if (ownerId) await mirrorOrgPlan(admin, ownerId);
  }

  const { error: logError } = await admin
    .from('billing_events')
    .insert({ event_id: result.eventId, provider: providerName, action: result.action });
  // A concurrent delivery may have logged it first; that is fine.
  if (logError && logError.code !== '23505') throw new Error(`event log failed: ${logError.message}`);

  return result.action === 'ignore' ? 'ignored' : 'applied';
}
