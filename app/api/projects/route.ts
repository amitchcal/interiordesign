import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { MARKET_PROFILES } from '@/lib/market-profiles';
import { checkProjectQuota, quotaExceededMessage } from '@/lib/billing/quota';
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

  const supabase = createSupabaseServerClient();

  // Org projects: caller must be the org owner or a designer member; the org owner's plan pays.
  const orgId = typeof body.org_id === 'string' && body.org_id ? body.org_id : null;
  let billingOwnerId = user.id;
  if (orgId) {
    const { data: org } = await supabase.from('organizations').select('id, owner_id').eq('id', orgId).maybeSingle();
    if (!org) {
      return NextResponse.json({ error: { code: 'not_found', message: 'Organisation not found.' } }, { status: 404 });
    }
    if (org.owner_id !== user.id) {
      const { data: membership } = await supabase
        .from('org_members')
        .select('role')
        .eq('org_id', orgId)
        .eq('user_id', user.id)
        .maybeSingle();
      if (!membership || membership.role === 'viewer') {
        return NextResponse.json(
          { error: { code: 'forbidden', message: 'Viewers cannot create projects in this organisation.' } },
          { status: 403 }
        );
      }
    }
    billingOwnerId = org.owner_id as string;
  }

  // Quota check, driven by the billing owner's active subscription.
  let quota;
  try {
    quota = await checkProjectQuota(supabaseAdmin, billingOwnerId, orgId);
  } catch {
    return NextResponse.json({ error: { code: 'server_error', message: 'Could not check your plan quota.' } }, { status: 500 });
  }
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: { code: 'quota_exceeded', message: quotaExceededMessage(quota) },
        quota: { used: quota.used, limit: quota.limit, plan: quota.plan },
      },
      { status: 402 }
    );
  }

  const { data: project, error: insertError } = await supabase
    .from('projects')
    .insert({
      user_id: user.id,
      org_id: orgId,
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
