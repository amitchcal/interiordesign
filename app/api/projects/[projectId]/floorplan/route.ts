import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { runFloorplanParse } from '@/lib/engines/floorplan';
import type { FloorplanOutput } from '@/lib/engines/floorplan';

type Params = { params: Promise<{ projectId: string }> };

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
type AllowedType = (typeof ALLOWED_TYPES)[number];
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

async function assertProjectOwner(projectId: string, userId: string) {
  const supabase = createSupabaseServerClient();
  const { data } = await supabase
    .from('projects')
    .select('id, intake')
    .eq('id', projectId)
    .eq('user_id', userId)
    .single();
  if (!data) throw Object.assign(new Error('not_found'), { status: 404 });
  return data as { id: string; intake: { area_unit?: string } | null };
}

// POST /api/projects/:id/floorplan — upload + parse
export async function POST(request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const { projectId } = await params;

  let project: { id: string; intake: { area_unit?: string } | null };
  try {
    project = await assertProjectOwner(projectId, user.id);
  } catch {
    return NextResponse.json({ error: { code: 'not_found', message: 'Project not found.' } }, { status: 404 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get('file');
  if (!file || !(file instanceof Blob)) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'No file uploaded. Send multipart/form-data with field "file".' } },
      { status: 422 }
    );
  }

  if (!ALLOWED_TYPES.includes(file.type as AllowedType)) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: `Unsupported file type "${file.type}". Use JPEG, PNG, or WebP.` } },
      { status: 422 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'File exceeds 10 MB limit.' } },
      { status: 422 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Upload to Supabase Storage
  const supabase = createSupabaseServerClient();
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const storagePath = `${user.id}/${projectId}/floorplan.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('floor-plans')
    .upload(storagePath, buffer, { contentType: file.type, upsert: true });

  if (uploadError) {
    return NextResponse.json({ error: { code: 'server_error', message: uploadError.message } }, { status: 500 });
  }

  // Store path reference on floor_plans table
  const { data: fpRow, error: fpError } = await supabase
    .from('floor_plans')
    .upsert(
      { project_id: projectId, storage_path: storagePath, parse_status: 'processing' },
      { onConflict: 'project_id' }
    )
    .select('id')
    .single();

  if (fpError) {
    return NextResponse.json({ error: { code: 'server_error', message: fpError.message } }, { status: 500 });
  }

  // Run vision parse
  const areaUnit = project.intake?.area_unit ?? 'sq ft';
  let parseResult: FloorplanOutput;
  try {
    parseResult = await runFloorplanParse({
      imageBase64: buffer.toString('base64'),
      mediaType: file.type as AllowedType,
      areaUnit,
    });
  } catch (err) {
    await supabase.from('floor_plans').update({ parse_status: 'failed' }).eq('id', fpRow.id);
    return NextResponse.json(
      { error: { code: 'provider_error', message: err instanceof Error ? err.message : 'Vision parse failed.' } },
      { status: 502 }
    );
  }

  // Store parse result and upsert rooms
  await supabase.from('floor_plans').update({
    parse_status: 'done',
    parsed_rooms: parseResult.rooms,
    parse_notes: parseResult.parse_notes,
  }).eq('id', fpRow.id);

  // Upsert rooms into rooms table (confidence-filtered: ≥0.5)
  const highConfidence = parseResult.rooms.filter(r => r.confidence >= 0.5);
  if (highConfidence.length > 0) {
    await supabase.from('rooms').upsert(
      highConfidence.map(r => ({
        project_id: projectId,
        name: r.name,
        area: r.area,
        area_unit: parseResult.area_unit,
        notes: r.notes || null,
      })),
      { onConflict: 'project_id,name' }
    );
  }

  return NextResponse.json({
    floorplan_id: fpRow.id,
    storage_path: storagePath,
    result: parseResult,
  });
}

// GET /api/projects/:id/floorplan — return latest parse result
export async function GET(_request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const { projectId } = await params;

  try { await assertProjectOwner(projectId, user.id); }
  catch { return NextResponse.json({ error: { code: 'not_found', message: 'Project not found.' } }, { status: 404 }); }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from('floor_plans')
    .select('id, storage_path, parse_status, parsed_rooms, parse_notes, created_at')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ floorplan: data });
}
