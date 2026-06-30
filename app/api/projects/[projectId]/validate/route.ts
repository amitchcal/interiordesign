import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { getMarketProfile } from '@/lib/market';
import { runValidationEngine } from '@/lib/engines/validation';
import type { MarketProfile } from '@/types/market';

type Params = { params: Promise<{ projectId: string }> };

export async function POST(_request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const { projectId } = await params;
  const supabase = createSupabaseServerClient();

  // Fetch project (ownership check via RLS)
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
      { error: { code: 'validation_error', message: 'Project has no intake data. Complete the intake form first.' } },
      { status: 422 }
    );
  }

  // Fetch market profile
  const marketProfile = await getMarketProfile(project.market_profile_id).catch(() => null);
  if (!marketProfile) {
    return NextResponse.json(
      { error: { code: 'not_found', message: `Market profile "${project.market_profile_id}" not found.` } },
      { status: 404 }
    );
  }

  // Fetch rooms
  const { data: rooms } = await supabase
    .from('rooms')
    .select('name, area, area_unit')
    .eq('project_id', projectId);

  // Run validation engine
  let result;
  try {
    result = await runValidationEngine({
      market_profile: marketProfile as MarketProfile,
      intake: {
        ...(project.intake as Record<string, unknown>),
        rooms: rooms ?? [],
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: { code: 'provider_error', message: err instanceof Error ? err.message : 'Validation engine failed.' } },
      { status: 502 }
    );
  }

  // Persist validation result on project intake
  await supabase
    .from('projects')
    .update({
      intake: {
        ...(project.intake as Record<string, unknown>),
        _validation: result,
        _validated_at: new Date().toISOString(),
      },
    })
    .eq('id', projectId);

  // Also upsert project_validations so the concept route can gate on it
  const issues = result.missing.map((f: string) => ({ field: f, message: 'Required field missing' }));
  await supabase
    .from('project_validations')
    .upsert(
      { project_id: projectId, ok: result.ok, issues, validated_at: new Date().toISOString() },
      { onConflict: 'project_id' }
    );

  return NextResponse.json({ validation: result });
}
