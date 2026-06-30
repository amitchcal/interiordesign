import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { getMarketProfile } from '@/lib/market';
import { runProposalEngine } from '@/lib/engines/proposal';
import type { MarketProfile } from '@/types/market';
import type { ConceptOutput } from '@/lib/engines/concept';
import type { BoqOutput } from '@/lib/engines/boq';

type Params = { params: Promise<{ projectId: string }> };

export async function POST(request: NextRequest, { params }: Params) {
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

  const [{ data: conceptRow }, { data: boqSummary }, { data: boqItems }] = await Promise.all([
    supabase.from('design_concepts').select('concept').eq('project_id', projectId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('boq_summaries').select('*').eq('project_id', projectId).eq('version', 1).maybeSingle(),
    supabase.from('boq_items').select('*').eq('project_id', projectId).eq('version', 1).order('room'),
  ]);

  if (!conceptRow) {
    return NextResponse.json({ error: { code: 'validation_error', message: 'Generate a concept first.' } }, { status: 422 });
  }
  if (!boqSummary) {
    return NextResponse.json({ error: { code: 'validation_error', message: 'Generate a BOQ first.' } }, { status: 422 });
  }

  const marketProfile = await getMarketProfile(project.market_profile_id).catch(() => null);
  if (!marketProfile) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Market profile not found.' } }, { status: 404 });
  }

  // Fetch designer brand name from profile
  const { data: profileRow } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .maybeSingle();

  const body = await request.json().catch(() => ({}));
  const designerBrand = body.designer_brand ?? (profileRow as { full_name?: string } | null)?.full_name ?? 'Your Design Studio';

  const boq: BoqOutput = {
    items: (boqItems ?? []) as BoqOutput['items'],
    subtotal_minor: boqSummary.subtotal_minor as number,
    tax_minor: boqSummary.tax_minor as number,
    total_minor: boqSummary.total_minor as number,
    currency: boqSummary.currency as string,
    budget_total_minor: 0,
    budget_delta_minor: boqSummary.budget_delta_minor as number ?? 0,
    value_engineering: (boqSummary.value_eng as BoqOutput['value_engineering']) ?? [],
    assumptions: [],
  };

  let result;
  try {
    result = await runProposalEngine({
      market_profile: marketProfile as MarketProfile,
      intake: project.intake as Record<string, unknown>,
      concept: conceptRow.concept as ConceptOutput,
      boq,
      designer_brand: designerBrand,
    });
  } catch (err) {
    return NextResponse.json(
      { error: { code: 'provider_error', message: err instanceof Error ? err.message : 'Proposal engine failed.' } },
      { status: 502 }
    );
  }

  // Persist proposal copy
  const { data: proposal, error: insertErr } = await supabase
    .from('proposals')
    .upsert(
      { project_id: projectId, version: 1, copy: result },
      { onConflict: 'project_id,version' }
    )
    .select('id')
    .single();

  if (insertErr) {
    return NextResponse.json({ error: { code: 'server_error', message: insertErr.message } }, { status: 500 });
  }

  return NextResponse.json({ proposal_id: proposal.id, proposal: result }, { status: 201 });
}

export async function GET(_request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const { projectId } = await params;
  const supabase = createSupabaseServerClient();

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
    .from('proposals')
    .select('id, copy, pdf_url, version, created_at')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ proposal: data });
}
