import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { getMarketProfile } from '@/lib/market';
import { runConceptEngine } from '@/lib/engines/concept';
import type { MarketProfile } from '@/types/market';

type Params = { params: Promise<{ projectId: string }> };

export async function POST(_request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const { projectId } = await params;
  const supabase = createSupabaseServerClient();

  const { data: project } = await supabase
    .from('projects')
    .select('id, market_profile_id, intake')
    .eq('id', projectId)
    .eq('user_id', user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Project not found.' } }, { status: 404 });
  }

  if (!project.intake) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Complete the intake form before generating a concept.' } },
      { status: 422 }
    );
  }

  // Check intake was validated
  const intake = project.intake as Record<string, unknown>;
  if (!intake._validation || !(intake._validation as { ok: boolean }).ok) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Run validation (POST /validate) and resolve any issues before generating a concept.' } },
      { status: 422 }
    );
  }

  const marketProfile = await getMarketProfile(project.market_profile_id).catch(() => null);
  if (!marketProfile) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Market profile not found.' } }, { status: 404 });
  }

  const { data: rooms } = await supabase
    .from('rooms')
    .select('name, area, area_unit, notes')
    .eq('project_id', projectId);

  // Fetch designer DNA if available
  const { data: dnaProfile } = await supabase
    .from('designer_dna_profiles')
    .select('dna_vector')
    .eq('owner_id', user.id)
    .maybeSingle();

  let result;
  try {
    result = await runConceptEngine({
      market_profile: marketProfile as MarketProfile,
      intake: intake,
      rooms: (rooms ?? []).map(r => ({ name: r.name, area: r.area, area_unit: r.area_unit })),
      designer_dna: dnaProfile?.dna_vector ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: { code: 'provider_error', message: err instanceof Error ? err.message : 'Concept engine failed.' } },
      { status: 502 }
    );
  }

  // Persist concept
  const { data: concept, error: insertErr } = await supabase
    .from('design_concepts')
    .upsert(
      { project_id: projectId, concept: result, version: 1 },
      { onConflict: 'project_id,version' }
    )
    .select('id, created_at')
    .single();

  if (insertErr) {
    return NextResponse.json({ error: { code: 'server_error', message: insertErr.message } }, { status: 500 });
  }

  return NextResponse.json({ concept_id: concept.id, concept: result }, { status: 201 });
}

export async function GET(_request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const { projectId } = await params;
  const supabase = createSupabaseServerClient();

  // Ownership via project lookup
  const { data: project } = await supabase
    .from('projects')
    .select('id')
    .eq('id', projectId)
    .eq('user_id', user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Project not found.' } }, { status: 404 });
  }

  const { data, error } = await supabase
    .from('design_concepts')
    .select('id, concept_data, version, created_at')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ concept: data });
}
