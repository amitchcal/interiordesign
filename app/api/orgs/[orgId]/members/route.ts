import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { INVITABLE_ROLES, findOrInviteUser, listOrgMembers, seatsRemaining } from '@/lib/agency/members';

const AddMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(INVITABLE_ROLES).default('designer'),
});

type Params = { params: { orgId: string } };

const notFound = () =>
  NextResponse.json({ error: { code: 'not_found', message: 'Organisation not found.' } }, { status: 404 });

// POST /api/orgs/:orgId/members — owner invites a member by email (Agency plan, seat-limited).
export async function POST(request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }
  const { orgId } = params;

  const supabase = createSupabaseServerClient();
  const { data: org } = await supabase
    .from('organizations')
    .select('id, plan, owner_id')
    .eq('id', orgId)
    .eq('owner_id', user.id)
    .maybeSingle();
  if (!org) return notFound();

  const body = await request.json().catch(() => ({}));
  const parsed = AddMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Invalid request.', fields: parsed.error.flatten().fieldErrors } },
      { status: 422 }
    );
  }

  const { count } = await supabaseAdmin
    .from('org_members')
    .select('user_id', { count: 'exact', head: true })
    .eq('org_id', orgId)
    .neq('role', 'owner');
  if (seatsRemaining(org.plan as string, count ?? 0) <= 0) {
    return NextResponse.json(
      { error: { code: 'seat_limit', message: 'Your plan has no member seats left. Upgrade or remove a member first.' } },
      { status: 402 }
    );
  }

  try {
    const memberId = await findOrInviteUser(supabaseAdmin, parsed.data.email, `${request.nextUrl.origin}/agency`);
    if (memberId === user.id) {
      return NextResponse.json({ error: { code: 'validation_error', message: 'You already own this organisation.' } }, { status: 422 });
    }
    const { error } = await supabase
      .from('org_members')
      .upsert({ org_id: orgId, user_id: memberId, role: parsed.data.role }, { onConflict: 'org_id,user_id' });
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error('[orgs/members]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: { code: 'server_error', message: 'Could not invite this member.' } }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}

// GET /api/orgs/:orgId/members — any member of the org may list members.
export async function GET(_request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }
  const { orgId } = params;

  // RLS: the caller sees the org only if they own it or are a member.
  const supabase = createSupabaseServerClient();
  const { data: org } = await supabase.from('organizations').select('id').eq('id', orgId).maybeSingle();
  if (!org) return notFound();

  try {
    return NextResponse.json({ members: await listOrgMembers(supabaseAdmin, orgId) });
  } catch {
    return NextResponse.json({ error: { code: 'server_error', message: 'Could not load members.' } }, { status: 500 });
  }
}
