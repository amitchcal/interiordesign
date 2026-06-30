import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { generateProposal, buildProposalPDF } from '@/lib/engines/proposal';
import type { MarketId, IntakeData } from '@/types';
import type { ConceptOutput } from '@/lib/engines/concept-schema';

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
    .select('id, name, market_profile_id, intake')
    .eq('id', projectId)
    .eq('user_id', user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Project not found.' } }, { status: 404 });
  }

  if (!project.intake) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Complete the intake form before generating a proposal.' } },
      { status: 422 }
    );
  }

  const { data: validation } = await supabase
    .from('project_validations')
    .select('ok, issues')
    .eq('project_id', projectId)
    .maybeSingle();

  if (validation && validation.ok === false) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Fix validation issues before generating a proposal.', fields: validation.issues } },
      { status: 422 }
    );
  }

  const { data: roomRows } = await supabase
    .from('rooms')
    .select('name')
    .eq('project_id', projectId)
    .order('created_at');

  const rooms: string[] = (roomRows ?? []).map((r: { name: string }) => r.name);

  const { data: latestConcept } = await supabase
    .from('design_concepts')
    .select('concept')
    .eq('project_id', projectId)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  const concept = (latestConcept?.concept ?? null) as ConceptOutput | null;

  const { data: latestProposal } = await supabase
    .from('proposals')
    .select('version')
    .eq('project_id', projectId)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextVersion = (latestProposal?.version ?? 0) + 1;

  let engineResult;
  try {
    engineResult = await generateProposal(
      project.intake as IntakeData,
      project.market_profile_id as MarketId,
      rooms,
      concept
    );
  } catch (err) {
    return NextResponse.json(
      { error: { code: 'provider_error', message: err instanceof Error ? err.message : 'Proposal generation failed.' } },
      { status: 502 }
    );
  }

  let pdfBuffer: Buffer;
  try {
    pdfBuffer = await buildProposalPDF(
      engineResult.proposal,
      project.intake as IntakeData,
      project.market_profile_id as MarketId,
      project.name
    );
  } catch (err) {
    return NextResponse.json(
      { error: { code: 'server_error', message: err instanceof Error ? err.message : 'PDF rendering failed.' } },
      { status: 500 }
    );
  }

  const storagePath = `${user.id}/${projectId}/proposal-v${nextVersion}.pdf`;
  const { error: uploadError } = await supabase.storage
    .from('proposals')
    .upload(storagePath, pdfBuffer, { contentType: 'application/pdf', upsert: true });

  if (uploadError) {
    return NextResponse.json(
      { error: { code: 'server_error', message: `PDF upload failed: ${uploadError.message}` } },
      { status: 500 }
    );
  }

  const { data: publicUrlData } = supabase.storage.from('proposals').getPublicUrl(storagePath);
  const pdfUrl = publicUrlData.publicUrl;

  const boq = engineResult.proposal.boq_summary;

  const { data: proposalRow, error: insertError } = await supabase
    .from('proposals')
    .insert({
      project_id: projectId,
      version: nextVersion,
      proposal: engineResult.proposal,
      raw_json: engineResult.rawJson,
      pdf_url: pdfUrl,
      storage_path: storagePath,
      boq_total: boq.total,
      currency_code: boq.currency_code,
      currency_symbol: boq.currency_symbol,
      input_tokens: engineResult.inputTokens,
      output_tokens: engineResult.outputTokens,
    })
    .select()
    .single();

  if (insertError) {
    return NextResponse.json({ error: { code: 'server_error', message: insertError.message } }, { status: 500 });
  }

  return NextResponse.json(
    { proposal: proposalRow, pdf_url: pdfUrl, version: nextVersion, boq_total: boq.total, currency_symbol: boq.currency_symbol },
    { status: 201 }
  );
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

  const { data: proposals, error } = await supabase
    .from('proposals')
    .select('id, version, created_at, pdf_url, boq_total, currency_symbol, currency_code, input_tokens, output_tokens')
    .eq('project_id', projectId)
    .order('version', { ascending: false });

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ proposals });
}
