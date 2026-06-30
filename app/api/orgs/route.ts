import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';

const CreateOrgSchema = z.object({
  name: z.string().min(1).max(120),
});

export async function POST(request: NextRequest) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = CreateOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Invalid request.', fields: parsed.error.flatten().fieldErrors } },
      { status: 422 }
    );
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from('organizations')
    .insert({ name: parsed.data.name, owner_id: user.id })
    .select('id, name, plan, created_at')
    .single();

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}

export async function GET() {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from('organizations')
    .select('id, name, plan, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ orgs: data ?? [] });
}
