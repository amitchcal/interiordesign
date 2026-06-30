import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const metadata = { title: 'Billing — Interior Design' };

const PLAN_FEATURES: Record<string, string[]> = {
  free: ['3 active projects', 'Concept + BOQ + Proposal', 'DOCX + XLSX export'],
  starter: ['10 projects/month', 'Concept + BOQ + Proposal', 'DOCX + XLSX export'],
  pro: ['Unlimited projects', 'All Starter features', 'Designer DNA', 'Renders', 'Agency hub'],
};

export default async function BillingPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: sub } = await supabase
    .from('subscriptions')
    .select('plan, status, quota_projects, used_projects, period_end')
    .eq('owner_id', user.id)
    .eq('status', 'active')
    .maybeSingle();

  const plan = (sub?.plan as string | null) ?? 'free';
  const quotaProjects = (sub?.quota_projects as number | null) ?? 3;
  const usedProjects = (sub?.used_projects as number | null) ?? 0;
  const periodEnd = sub?.period_end as string | null;

  const features = PLAN_FEATURES[plan] ?? PLAN_FEATURES.free;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-semibold text-slate-900 mb-6">Billing</h1>

        {/* Current plan */}
        <Card className="mb-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Current Plan</CardTitle>
              <Badge variant={plan === 'free' ? 'secondary' : 'default'} className="capitalize">{plan}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-1.5">
              {features.map(f => (
                <li key={f} className="flex items-center gap-2 text-sm text-slate-700">
                  <span className="text-green-500">✓</span> {f}
                </li>
              ))}
            </ul>

            <div className="pt-2 border-t border-slate-100">
              <p className="text-sm text-slate-500">
                Projects used:{' '}
                <span className="font-medium text-slate-800">
                  {usedProjects} / {quotaProjects === -1 ? '∞' : quotaProjects}
                </span>
              </p>
              {periodEnd && (
                <p className="text-sm text-slate-500 mt-1">
                  Renews: <span className="font-medium text-slate-800">{new Date(periodEnd).toLocaleDateString()}</span>
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Upgrade options */}
        {plan === 'free' && (
          <div>
            <h2 className="text-lg font-semibold text-slate-800 mb-4">Upgrade</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                { id: 'starter', name: 'Starter', price: '₹1,999/mo', desc: '10 projects/month, all core engines' },
                { id: 'pro', name: 'Pro', price: '₹4,999/mo', desc: 'Unlimited projects, DNA, renders, agency' },
              ].map(p => (
                <Card key={p.id} className="border-indigo-100 hover:border-indigo-300 transition-colors">
                  <CardContent className="p-5">
                    <div className="flex justify-between items-start mb-3">
                      <h3 className="font-semibold text-slate-900">{p.name}</h3>
                      <span className="text-indigo-600 font-bold text-sm">{p.price}</span>
                    </div>
                    <p className="text-slate-500 text-sm mb-4">{p.desc}</p>
                    <Link
                      href={`/billing/checkout?plan=${p.id}&market=IN`}
                      className="block w-full text-center bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg py-2 transition-colors"
                    >
                      Upgrade to {p.name}
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
