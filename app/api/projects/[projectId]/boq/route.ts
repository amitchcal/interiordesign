import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { getMarketProfile, getRates } from '@/lib/market';
import { runBoqEngine } from '@/lib/engines/boq';
import type { MarketProfile } from '@/types/market';
import type { ConceptOutput } from '@/lib/engines/concept';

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

  // Fetch latest concept
  const { data: conceptRow } = await supabase
    .from('design_concepts')
    .select('concept')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!conceptRow) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Generate a concept first (POST /concept).' } },
      { status: 422 }
    );
  }

  const marketProfile = await getMarketProfile(project.market_profile_id).catch(() => null);
  if (!marketProfile) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Market profile not found.' } }, { status: 404 });
  }

  const intake = project.intake as Record<string, unknown>;
  const rates = await getRates(project.market_profile_id, {
    tier: (intake.budget_tier as string | undefined) ?? undefined,
  });

  let result;
  try {
    result = await runBoqEngine({
      market_profile: marketProfile as MarketProfile,
      intake,
      concept: conceptRow.concept as ConceptOutput,
      rate_library: rates,
    });
  } catch (err) {
    return NextResponse.json(
      { error: { code: 'provider_error', message: err instanceof Error ? err.message : 'BOQ engine failed.' } },
      { status: 502 }
    );
  }

  // Persist: delete old items for version 1, insert new
  await supabase.from('boq_items').delete().eq('project_id', projectId).eq('version', 1);

  const { error: itemsErr } = await supabase.from('boq_items').insert(
    result.items.map(item => ({
      project_id: projectId,
      version: 1,
      room: item.room,
      item_code: item.item_code,
      spec: item.spec,
      qty: item.qty,
      unit: item.unit,
      rate_minor: item.rate_minor,
      amount_minor: item.amount_minor,
      tier: item.tier,
    }))
  );

  if (itemsErr) {
    return NextResponse.json({ error: { code: 'server_error', message: itemsErr.message } }, { status: 500 });
  }

  await supabase.from('boq_summaries').upsert(
    {
      project_id: projectId,
      version: 1,
      subtotal_minor: result.subtotal_minor,
      tax_minor: result.tax_minor,
      total_minor: result.total_minor,
      currency: result.currency,
      budget_delta_minor: result.budget_delta_minor,
      value_eng: result.value_engineering,
    },
    { onConflict: 'project_id,version' }
  );

  return NextResponse.json({ boq: result }, { status: 201 });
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

  const [{ data: items }, { data: summary }] = await Promise.all([
    supabase.from('boq_items').select('*').eq('project_id', projectId).eq('version', 1).order('room'),
    supabase.from('boq_summaries').select('*').eq('project_id', projectId).eq('version', 1).maybeSingle(),
  ]);

  return NextResponse.json({ items: items ?? [], summary });
}
