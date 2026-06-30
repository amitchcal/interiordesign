import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import type { MarketProfile } from '@/types/market';

export async function GET() {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from('market_profiles')
    .select('code, name, currency_code, currency_symbol, locale, measurement, tax_label, default_tax_rate, tiers, regions')
    .eq('active', true)
    .order('code');

  if (error) {
    return NextResponse.json({ error: { code: 'server_error', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ markets: (data ?? []) as Partial<MarketProfile>[] });
}
