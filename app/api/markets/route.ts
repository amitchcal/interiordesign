import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';

export async function GET() {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from('market_profiles')
    .select('market_code, config')
    .eq('active', true)
    .order('market_code');

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  const markets = (data ?? []).map(m => ({
    market_code: m.market_code,
    display_name: (m.config as { display_name: string }).display_name,
    currency: (m.config as { currency: { code: string; symbol: string } }).currency,
  }));

  return NextResponse.json({ markets });
}
