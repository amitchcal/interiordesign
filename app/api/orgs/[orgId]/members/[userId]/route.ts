import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';

type Params = { params: { orgId: string; userId: string } };

// DELETE /api/orgs/:orgId/members/:userId — owner removes a member (never the owner).
export async function DELETE(_request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }
  const { orgId, userId } = params;

  const supabase = createSupabaseServerClient();
  const { data: org } = await supabase
    .from('organizations')
    .select('id, owner_id')
    .eq('id', orgId)
    .eq('owner_id', user.id)
    .maybeSingle();
  if (!org) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Organisation not found.' } }, { status: 404 });
  }
  if (userId === org.owner_id) {
    return NextResponse.json({ error: { code: 'validation_error', message: 'The owner cannot be removed.' } }, { status: 422 });
  }

  const { error } = await supabase.from('org_members').delete().eq('org_id', orgId).eq('user_id', userId);
  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: 'Could not remove this member.' } }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
