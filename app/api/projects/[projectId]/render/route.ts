import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { getRenderProvider } from '@/lib/providers/render';
import type { RenderBrief } from '@/types/render';
import type { ConceptOutput } from '@/lib/engines/concept';

type Params = { params: Promise<{ projectId: string }> };

// POST /api/projects/:id/render — dispatch render jobs for all rooms
export async function POST(_request: NextRequest, { params }: Params) {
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

  const { data: conceptRow } = await supabase
    .from('design_concepts')
    .select('concept')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!conceptRow) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Generate a concept first.' } },
      { status: 422 }
    );
  }

  const concept = conceptRow.concept as ConceptOutput;
  const provider = getRenderProvider();
  const jobs: Array<{ room: string; job_id: string; status: string }> = [];
  const errors: Array<{ room: string; error: string }> = [];

  // Dispatch one render job per room
  for (const room of concept.rooms) {
    const brief: RenderBrief = {
      room: room.name,
      room_label: room.name,
      style_preference: room.style_direction,
      space_type: room.name,
      total_area_sqft: 0,
      location_city: '',
      boq_highlights: room.render_brief.key_materials,
      extra_instructions: room.render_brief.lighting,
    };

    try {
      const job = await provider.dispatch(brief);

      // Persist render_job row
      await supabase.from('render_jobs').insert({
        project_id: projectId,
        room: room.name,
        provider: process.env.RENDER_PROVIDER ?? 'stub',
        brief,
        external_job_id: job.externalJobId,
        status: 'dispatched',
      });

      jobs.push({ room: room.name, job_id: job.externalJobId, status: 'dispatched' });
    } catch (err) {
      errors.push({ room: room.name, error: err instanceof Error ? err.message : 'dispatch failed' });
    }
  }

  if (jobs.length === 0 && errors.length > 0) {
    return NextResponse.json(
      { error: { code: 'provider_error', message: 'All render dispatches failed.', errors } },
      { status: 502 }
    );
  }

  return NextResponse.json({ jobs, errors: errors.length ? errors : undefined }, { status: 202 });
}

// GET /api/projects/:id/render — poll all render jobs and update status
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

  const { data: renderJobs, error } = await supabase
    .from('render_jobs')
    .select('id, room, brief, external_job_id, status, output_url, created_at')
    .eq('project_id', projectId)
    .order('created_at');

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  // Poll any still-running jobs
  const provider = getRenderProvider();
  const updated = await Promise.all(
    (renderJobs ?? []).map(async rj => {
      if (rj.status === 'done' || rj.status === 'failed') return rj;
      try {
        const polled = await provider.poll(rj.external_job_id as string);
        if (polled.status !== rj.status) {
          await supabase
            .from('render_jobs')
            .update({ status: polled.status, output_url: polled.output_url ?? null })
            .eq('id', rj.id);
          return { ...rj, status: polled.status, output_url: polled.output_url };
        }
      } catch {
        // ignore poll errors; return current state
      }
      return rj;
    })
  );

  return NextResponse.json({ renders: updated });
}
