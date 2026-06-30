import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';

const BUCKET = 'dna-assets';
const MAX_SIZE_BYTES = 20 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];

export async function POST(req: NextRequest) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in.' } }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: { code: 'validation_error', message: 'Invalid multipart form data.' } }, { status: 400 });
  }

  const dnaId = formData.get('dna_id') as string | null;
  const file  = formData.get('file') as File | null;

  if (!dnaId) return NextResponse.json({ error: { code: 'validation_error', message: 'dna_id is required.' } }, { status: 400 });
  if (!file)  return NextResponse.json({ error: { code: 'validation_error', message: 'file is required.' } }, { status: 400 });

  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json({ error: { code: 'validation_error', message: `Unsupported file type: ${file.type}.` } }, { status: 422 });
  }

  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json({ error: { code: 'validation_error', message: 'File exceeds 20 MB limit.' } }, { status: 413 });
  }

  const { data: dnaProfile, error: profileErr } = await supabase
    .from('designer_dna_profiles')
    .select('id, status')
    .eq('id', dnaId)
    .eq('user_id', user.id)
    .single();

  if (profileErr || !dnaProfile) {
    return NextResponse.json({ error: { code: 'not_found', message: 'DNA profile not found.' } }, { status: 404 });
  }

  const ext = file.name.split('.').pop() ?? 'bin';
  const storagePath = `${dnaId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const arrayBuffer = await file.arrayBuffer();

  const { error: uploadErr } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, arrayBuffer, { contentType: file.type, upsert: false });

  if (uploadErr) {
    return NextResponse.json({ error: { code: 'server_error', message: `Storage upload failed: ${uploadErr.message}` } }, { status: 500 });
  }

  const assetType = file.type === 'application/pdf' ? 'pdf' : 'image';

  const { data: asset, error: insertErr } = await supabase
    .from('dna_training_assets')
    .insert({
      dna_id: dnaId,
      storage_path: storagePath,
      original_name: file.name,
      mime_type: file.type,
      size_bytes: file.size,
      asset_type: assetType,
      status: 'uploaded',
    })
    .select('id, storage_path, original_name, status')
    .single();

  if (insertErr || !asset) {
    await supabase.storage.from(BUCKET).remove([storagePath]);
    return NextResponse.json({ error: { code: 'server_error', message: insertErr?.message ?? 'Failed to record asset.' } }, { status: 500 });
  }

  await supabase
    .from('designer_dna_profiles')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', dnaId);

  return NextResponse.json({ asset }, { status: 201 });
}
