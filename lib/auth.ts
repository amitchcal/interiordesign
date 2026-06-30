import { createSupabaseServerClient } from '@/lib/supabase-server';

export interface Profile {
  id: string;
  user_id: string;
  full_name: string | null;
  designer_brand: string | null;
  default_market_code: string;
  created_at: string;
}

/** Get the authenticated user or return null. */
export async function getUser() {
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

/** Get the authenticated user and throw a typed 401 if absent. */
export async function requireUser() {
  const user = await getUser();
  if (!user) throw Object.assign(new Error('unauthorized'), { status: 401 });
  return user;
}

/**
 * Upsert a profiles row on first login.
 * Called from the auth callback — idempotent via ON CONFLICT DO NOTHING.
 */
export async function ensureProfile(userId: string, fullName?: string | null) {
  const supabase = createSupabaseServerClient();
  const { error } = await supabase.from('profiles').upsert(
    { user_id: userId, full_name: fullName ?? null },
    { onConflict: 'user_id', ignoreDuplicates: true }
  );
  if (error) throw new Error(`Failed to create profile: ${error.message}`);
}
