import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { generateBoq } from '@/lib/engines/boq';
import type { ProjectIntake } from '@/types/validation';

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
    .select('id, market_profile_id, intake, status')
    .eq('id', projectId)
    .eq('user_id', user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Project not found.' } }, { status: 404 });
  }

  if (!project.intake) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Complete the intake form before generating a BOQ.' } },
      { status: 422 }
    );
  }

  const intake = project.intake as Record<string, unknown>;
  if (!intake._validation || !(intake._validation as { ok: boolean }).ok) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Validate the project before generating a BOQ.' } },
      { status: 422 }
    );
  }

  const marketCode = (project.market_profile_id as string) ?? 'IN';

  let result;
  try {
    result = await generateBoq(intake as ProjectIntake, marketCode);
  } catch (err) {
    return NextResponse.json(
      { error: { code: 'provider_error', message: err instanceof Error ? err.message : 'BOQ engine failed.' } },
      { status: 502 }
    );
  }

  const { boq_items, boq_summaries, overall, value_engineering } = result;

  // Delete old items and summaries, then insert fresh
  await supabase.from('boq_items').delete().eq('project_id', projectId);
  await supabase.from('boq_summaries').delete().eq('project_id', projectId);

  const itemRows = boq_items.map((item, idx) => ({
    project_id:   projectId,
    sort_order:   idx,
    item_code:    item.item_code,
    label:        item.label,
    category:     item.category,
    sub_category: item.sub_category ?? null,
    quantity:     item.quantity,
    unit:         item.unit,
    rate_minor:   item.rate_minor,
    amount_minor: item.amount_minor,
    tax_rate_bps: item.tax_rate_bps,
    tax_minor:    item.tax_minor,
    total_minor:  item.total_minor,
    notes:        item.notes ?? null,
  }));

  const { error: itemsErr } = await supabase.from('boq_items').insert(itemRows);
  if (itemsErr) {
    return NextResponse.json({ error: { code: 'server_error', message: itemsErr.message } }, { status: 500 });
  }

  const summaryRows = boq_summaries.map((s) => ({ project_id: projectId, ...s }));
  const { error: sumErr } = await supabase
    .from('boq_summaries')
    .upsert(summaryRows, { onConflict: 'project_id,category' });
  if (sumErr) {
    return NextResponse.json({ error: { code: 'server_error', message: sumErr.message } }, { status: 500 });
  }

  const boq_meta = { ...overall, value_engineering, generated_at: new Date().toISOString() };
  await supabase
    .from('projects')
    .update({ boq_meta })
    .eq('id', projectId);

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
    .select('id, boq_meta')
    .eq('id', projectId)
    .eq('user_id', user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Project not found.' } }, { status: 404 });
  }

  const [{ data: items }, { data: summaries }] = await Promise.all([
    supabase.from('boq_items').select('*').eq('project_id', projectId).order('sort_order'),
    supabase.from('boq_summaries').select('*').eq('project_id', projectId).order('category'),
  ]);

  return NextResponse.json({
    boq_items:         items ?? [],
    boq_summaries:     summaries ?? [],
    overall:           project.boq_meta ?? null,
    value_engineering: (project.boq_meta as Record<string, unknown>)?.value_engineering ?? [],
  });
}
