import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { runDnaEngine } from '@/lib/engines/dna';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_IMAGES = 20;
const MIN_IMAGES = 3;

// POST /api/dna — upload reference images + run DNA engine
export async function POST(request: NextRequest) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: { code: 'validation_error', message: 'Send multipart/form-data.' } }, { status: 422 });
  }

  const files = formData.getAll('files').filter(f => f instanceof Blob) as Blob[];
  if (files.length < MIN_IMAGES) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: `Upload at least ${MIN_IMAGES} images.` } },
      { status: 422 }
    );
  }
  if (files.length > MAX_IMAGES) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: `Maximum ${MAX_IMAGES} images per training run.` } },
      { status: 422 }
    );
  }

  const invalid = files.find(f => !ALLOWED_TYPES.includes(f.type) || f.size > MAX_BYTES);
  if (invalid) {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Each file must be JPEG/PNG/WebP under 10 MB.' } },
      { status: 422 }
    );
  }

  const supabase = createSupabaseServerClient();

  // Upload each image to Supabase Storage
  const assetUrls: string[] = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${user.id}/dna/${Date.now()}-${i}.${ext}`;
    const buf = Buffer.from(await file.arrayBuffer());

    const { error } = await supabase.storage
      .from('dna-assets')
      .upload(path, buf, { contentType: file.type, upsert: false });

    if (error) {
      return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
    }

    const { data: { publicUrl } } = supabase.storage.from('dna-assets').getPublicUrl(path);
    assetUrls.push(publicUrl);
  }

  // Run DNA engine
  let dnaResult;
  try {
    dnaResult = await runDnaEngine(assetUrls);
  } catch (err) {
    return NextResponse.json(
      { error: { code: 'provider_error', message: err instanceof Error ? err.message : 'DNA engine failed.' } },
      { status: 502 }
    );
  }

  // Upsert DNA profile (one per designer)
  const { data: profile, error: upsertErr } = await supabase
    .from('designer_dna_profiles')
    .upsert(
      {
        owner_id: user.id,
        name: `${user.email ?? 'Designer'} DNA`,
        dna: dnaResult,
        source_count: files.length,
      },
      { onConflict: 'owner_id' }
    )
    .select('id')
    .single();

  if (upsertErr) {
    return NextResponse.json({ error: { code: 'server_error', message: upsertErr.message } }, { status: 500 });
  }

  // Store asset references
  await supabase.from('dna_training_assets').insert(
    assetUrls.map(url => ({ dna_id: profile.id, asset_url: url, kind: 'render' }))
  );

  return NextResponse.json({ dna_id: profile.id, dna: dnaResult }, { status: 201 });
}

// GET /api/dna — return current designer's DNA profile
export async function GET() {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from('designer_dna_profiles')
    .select('id, name, dna, source_count, created_at')
    .eq('owner_id', user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ dna: data });
}
