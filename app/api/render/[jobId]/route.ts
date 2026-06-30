import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { getRenderProvider, ProviderError, ProviderConfigError } from '@/lib/providers/render';
import type { RenderJobRow, RenderStatus } from '@/types/render';

type Params = { params: Promise<{ jobId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in.' } }, { status: 401 });
  }

  const { jobId } = await params;
  const supabase = createSupabaseServerClient();

  const { data: job, error } = await supabase
    .from('render_jobs')
    .select('*')
    .eq('id', jobId)
    .single();

  if (error || !job) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Job not found.' } }, { status: 404 });
  }

  const row = job as RenderJobRow;

  if (row.status === 'done' || row.status === 'failed') {
    return NextResponse.json(toResponse(row));
  }

  if (!row.external_job_id) {
    return NextResponse.json(toResponse(row));
  }

  let provider;
  try {
    provider = getRenderProvider();
  } catch (err) {
    return NextResponse.json({ ...toResponse(row), warning: (err as Error).message });
  }

  let pollResult;
  try {
    pollResult = await provider.poll(row.external_job_id);
  } catch (err) {
    const isProviderErr = err instanceof ProviderError || err instanceof ProviderConfigError;
    return NextResponse.json(
      { ...toResponse(row), error: 'provider_error', detail: isProviderErr ? (err as Error).message : 'Polling failed' },
      { status: 502 }
    );
  }

  if (pollResult.status !== row.status) {
    const patch: Record<string, unknown> = { status: pollResult.status, updated_at: new Date().toISOString() };
    if (pollResult.status === 'done') {
      patch.output_url = pollResult.output_url ?? null;
      patch.completed_at = new Date().toISOString();
    }
    if (pollResult.status === 'failed') {
      patch.error = pollResult.error ?? 'Provider reported failure';
      patch.completed_at = new Date().toISOString();
    }
    await supabase.from('render_jobs').update(patch).eq('id', jobId);
  }

  return NextResponse.json({
    jobId: row.id,
    projectId: row.project_id,
    room: row.room,
    provider: row.provider,
    status: pollResult.status as RenderStatus,
    output_url: pollResult.output_url ?? row.output_url ?? null,
    error: pollResult.error ?? null,
    created_at: row.created_at,
  });
}

function toResponse(row: RenderJobRow) {
  return {
    jobId: row.id,
    projectId: row.project_id,
    room: row.room,
    provider: row.provider,
    status: row.status,
    output_url: row.output_url,
    error: row.error,
    created_at: row.created_at,
  };
}
