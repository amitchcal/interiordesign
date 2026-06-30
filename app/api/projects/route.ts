import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { FREE_PROJECT_LIMIT, MARKET_PROFILES } from '@/lib/market-profiles';
import type { CreateProjectRequest } from '@/types';

export async function GET() {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();
  const { data: projects, error } = await supabase
    .from('projects')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();

  // quota check
  const { data: userRow } = await supabase
    .from('users')
    .select('plan')
    .eq('id', user.id)
    .single();

  const plan = (userRow as { plan?: string } | null)?.plan ?? 'free';

  if (plan === 'free') {
    const { count } = await supabase
      .from('projects')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .neq('status', 'archived');

    if ((count ?? 0) >= FREE_PROJECT_LIMIT) {
      return NextResponse.json(
        {
          error: {
            code: 'quota_exceeded',
            message: `Free plan is limited to ${FREE_PROJECT_LIMIT} active projects. Upgrade to Pro to create unlimited projects.`,
          },
          quota: { used: count, limit: FREE_PROJECT_LIMIT, plan },
        },
        { status: 402 }
      );
    }
  }

  let body: CreateProjectRequest;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: { code: 'validation_error', message: 'Invalid JSON.' } }, { status: 400 });
  }

  const { name, market_profile_id, intake } = body;

  if (!name?.trim()) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Invalid request.', fields: { name: ['Project name is required.'] } } },
      { status: 422 }
    );
  }
  if (!market_profile_id || !(market_profile_id in MARKET_PROFILES)) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Invalid request.', fields: { market_profile_id: ['Invalid market.'] } } },
      { status: 422 }
    );
  }

  const { data: project, error: insertError } = await supabase
    .from('projects')
    .insert({
      user_id: user.id,
      name: name.trim(),
      market_profile_id,
      intake: intake ?? null,
      status: 'draft',
    })
    .select()
    .single();

  if (insertError) {
    return NextResponse.json({ error: { code: 'server_error', message: insertError.message } }, { status: 500 });
  }

  return NextResponse.json({ project }, { status: 201 });
}
