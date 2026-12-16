import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { resolveEntitlement, type ActiveSubscription } from '@/lib/billing/quota';

const CreateOrgSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

// POST /api/orgs — create an organisation (Agency plan only). The creator becomes its owner.
export async function POST(request: NextRequest) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = CreateOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Invalid request.', fields: parsed.error.flatten().fieldErrors } },
      { status: 422 }
    );
  }

  const supabase = createSupabaseServerClient();
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('plan, status, quota_projects, period_start, period_end')
    .eq('owner_id', user.id)
    .eq('status', 'active')
    .order('period_end', { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  const plan = resolveEntitlement((sub as ActiveSubscription | null) ?? null).plan;
  if (plan !== 'agency') {
    return NextResponse.json(
      { error: { code: 'plan_required', message: 'Organisations are part of the Agency plan. Upgrade to create one.' } },
      { status: 402 }
    );
  }

  const { data: org, error } = await supabase
    .from('organizations')
    .insert({ name: parsed.data.name, owner_id: user.id, plan })
    .select('id, name, plan, created_at')
    .single();
  if (error || !org) {
    return NextResponse.json({ error: { code: 'server_error', message: 'Could not create the organisation.' } }, { status: 500 });
  }

  // Owner membership row (service role: the members table is owner-managed and the org is brand new).
  const { error: memberError } = await supabaseAdmin
    .from('org_members')
    .upsert({ org_id: org.id, user_id: user.id, role: 'owner' }, { onConflict: 'org_id,user_id' });
  if (memberError) {
    return NextResponse.json({ error: { code: 'server_error', message: 'Could not add you to the organisation.' } }, { status: 500 });
  }

  return NextResponse.json(org, { status: 201 });
}

// GET /api/orgs — organisations the caller owns or belongs to (RLS-scoped).
export async function GET() {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from('organizations')
    .select('id, name, plan, owner_id, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: 'Could not load organisations.' } }, { status: 500 });
  }

  return NextResponse.json({ orgs: data ?? [] });
}
