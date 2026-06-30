import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';

type Params = { params: Promise<{ projectId: string }> };

async function assertProjectOwner(projectId: string, userId: string) {
  const supabase = createSupabaseServerClient();
  const { data } = await supabase
    .from('projects')
    .select('id')
    .eq('id', projectId)
    .eq('user_id', userId)
    .single();
  if (!data) throw Object.assign(new Error('not_found'), { status: 404 });
}

const RoomSchema = z.object({
  id: z.string().uuid().optional(), // omit for new rooms
  name: z.string().min(1).max(120),
  area: z.number().positive().nullable(),
  area_unit: z.string().min(1).max(20),
  notes: z.string().max(500).nullable().default(null),
});

const PutRoomsSchema = z.object({
  rooms: z.array(RoomSchema).min(1).max(50),
});

// GET /api/projects/:id/rooms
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
    .from('rooms')
    .select('id, name, area, area_unit, notes, created_at')
    .eq('project_id', projectId)
    .order('created_at');

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ rooms: data ?? [] });
}

// PUT /api/projects/:id/rooms — replace all rooms (confirmed after vision parse or manual entry)
export async function PUT(request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const { projectId } = await params;

  try { await assertProjectOwner(projectId, user.id); }
  catch { return NextResponse.json({ error: { code: 'not_found', message: 'Project not found.' } }, { status: 404 }); }

  const body = await request.json().catch(() => ({}));
  const parsed = PutRoomsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Invalid request.', fields: parsed.error.flatten().fieldErrors } },
      { status: 422 }
    );
  }

  const supabase = createSupabaseServerClient();

  // Replace: delete existing, insert new
  await supabase.from('rooms').delete().eq('project_id', projectId);

  const { data, error } = await supabase
    .from('rooms')
    .insert(
      parsed.data.rooms.map(r => ({
        project_id: projectId,
        name: r.name,
        area: r.area,
        area_unit: r.area_unit,
        notes: r.notes,
      }))
    )
    .select('id, name, area, area_unit, notes, created_at');

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ rooms: data ?? [] });
}
