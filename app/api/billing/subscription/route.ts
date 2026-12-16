import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { checkProjectQuota } from '@/lib/billing/quota';

// GET /api/billing/subscription — the caller's active plan and project quota usage.
export async function GET() {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from('subscriptions')
    .select('id, plan, provider, status, quota_projects, period_start, period_end')
    .eq('owner_id', user.id)
    .eq('status', 'active')
    .order('period_end', { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: 'Could not load your subscription.' } }, { status: 500 });
  }

  try {
    const quota = await checkProjectQuota(supabaseAdmin, user.id, null);
    return NextResponse.json({ subscription: data ?? { plan: 'free', status: 'active', period_end: null }, quota });
  } catch {
    return NextResponse.json({ error: { code: 'server_error', message: 'Could not load your quota.' } }, { status: 500 });
  }
}
