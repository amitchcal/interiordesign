import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in.' } }, { status: 401 });
  }

  const { id } = await params;
  const supabase = createSupabaseServerClient();

  const [{ data: profile, error: e1 }, { data: assets, error: e2 }] = await Promise.all([
    supabase.from('designer_dna_profiles').select('*').eq('id', id).eq('user_id', user.id).single(),
    supabase
      .from('dna_training_assets')
      .select('id, original_name, asset_type, status, analysis_notes, created_at')
      .eq('dna_id', id)
      .order('created_at'),
  ]);

  if (e1 || !profile) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Profile not found.' } }, { status: 404 });
  }

  return NextResponse.json({ profile, assets: assets ?? [] });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in.' } }, { status: 401 });
  }

  const { id } = await params;
  const supabase = createSupabaseServerClient();
  const body = await req.json().catch(() => ({})) as { project_id?: string };

  if (!body.project_id) {
    return NextResponse.json({ error: { code: 'validation_error', message: 'project_id is required.' } }, { status: 400 });
  }

  const { error } = await supabase
    .from('projects')
    .update({ dna_id: id, updated_at: new Date().toISOString() })
    .eq('id', body.project_id)
    .eq('user_id', user.id);

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ ok: true, dna_id: id, project_id: body.project_id });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in.' } }, { status: 401 });
  }

  const { id } = await params;
  const supabase = createSupabaseServerClient();

  const { error } = await supabase
    .from('designer_dna_profiles')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
