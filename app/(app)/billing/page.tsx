import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PricingCards } from '@/components/billing/PricingCard';
import { getPlan, UNLIMITED } from '@/lib/billing/plans';
import { checkProjectQuota } from '@/lib/billing/quota';
import type { MarketId } from '@/types';

export const metadata = { title: 'Billing — Interior Design' };
export const dynamic = 'force-dynamic';

export default async function BillingPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: sub }, { data: profile }, quota] = await Promise.all([
    supabase
      .from('subscriptions')
      .select('plan, status, period_end')
      .eq('owner_id', user.id)
      .eq('status', 'active')
      .order('period_end', { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle(),
    supabase.from('profiles').select('default_market_code').eq('user_id', user.id).maybeSingle(),
    checkProjectQuota(supabaseAdmin, user.id, null).catch(() => null),
  ]);

  const plan = getPlan(quota?.plan ?? (sub?.plan as string | undefined));
  const marketId = ((profile?.default_market_code as string | undefined) ?? 'IN') as MarketId;
  const periodEnd = sub?.period_end as string | null | undefined;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-semibold text-slate-900 mb-6">Billing</h1>

        <Card className="mb-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Current plan</CardTitle>
              <Badge variant={plan.id === 'free' ? 'secondary' : 'default'}>{plan.name}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-1.5">
              {plan.features.map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm text-slate-700">
                  <span className="text-green-500">✓</span> {f}
                </li>
              ))}
            </ul>
            <div className="pt-2 border-t border-slate-100 text-sm text-slate-500 space-y-1">
              {quota && (
                <p>
                  {quota.basis === 'active' ? 'Active projects' : 'Projects this period'}:{' '}
                  <span className="font-medium text-slate-800">
                    {quota.limit === UNLIMITED ? 'Unlimited' : `${quota.used} / ${quota.limit}`}
                  </span>
                </p>
              )}
              {periodEnd && (
                <p>
                  Current period ends:{' '}
                  <span className="font-medium text-slate-800">
                    {new Date(periodEnd).toLocaleDateString(marketId === 'IN' ? 'en-IN' : 'en-US')}
                  </span>
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <h2 className="text-lg font-semibold text-slate-800 mb-4">Plans</h2>
        <PricingCards marketId={marketId} currentPlan={plan.id} />
      </div>
    </div>
  );
}
