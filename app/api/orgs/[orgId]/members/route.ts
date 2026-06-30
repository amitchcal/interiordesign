import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';

const AddMemberSchema = z.object({
  user_id: z.string().uuid(),
  role: z.enum(['designer', 'viewer']).default('designer'),
});

type Params = { params: Promise<{ orgId: string }> };

async function assertOwner(orgId: string, userId: string) {
  const supabase = createSupabaseServerClient();
  const { data } = await supabase
    .from('organizations')
    .select('id')
    .eq('id', orgId)
    .eq('owner_id', userId)
    .single();
  if (!data) throw Object.assign(new Error('not_found'), { status: 404 });
}

export async function POST(request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const { orgId } = await params;

  try { await assertOwner(orgId, user.id); }
  catch { return NextResponse.json({ error: { code: 'not_found', message: 'Organization not found.' } }, { status: 404 }); }

  const body = await request.json().catch(() => ({}));
  const parsed = AddMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Invalid request.', fields: parsed.error.flatten().fieldErrors } },
      { status: 422 }
    );
  }

  const supabase = createSupabaseServerClient();
  const { error } = await supabase.from('org_members').upsert(
    { org_id: orgId, user_id: parsed.data.user_id, role: parsed.data.role },
    { onConflict: 'org_id,user_id' }
  );

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function GET(_request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const { orgId } = await params;

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from('org_members')
    .select('user_id, role')
    .eq('org_id', orgId);

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ members: data ?? [] });
}
