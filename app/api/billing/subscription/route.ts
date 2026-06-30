import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';

export async function GET() {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from('subscriptions')
    .select('id, plan, provider, status, quota_projects, used_projects, period_end')
    .eq('owner_id', user.id)
    .eq('status', 'active')
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  // Default to free plan if no subscription
  const subscription = data ?? {
    plan: 'free',
    status: 'active',
    quota_projects: 3,
    used_projects: 0,
    period_end: null,
  };

  return NextResponse.json({ subscription });
}
