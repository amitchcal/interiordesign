import { createSupabaseServerClient } from '@/lib/supabase-server';
import type { MarketProfile, RateRow, GetRatesOptions } from '@/types/market';

export type { MarketProfile, RateRow, GetRatesOptions };

export async function getMarketProfile(code: string): Promise<MarketProfile | null> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from('market_profiles')
    .select('*')
    .eq('code', code.toUpperCase())
    .eq('active', true)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`getMarketProfile(${code}): ${error.message}`);
  }
  return data as MarketProfile;
}

export async function getRates(
  code: string,
  options: GetRatesOptions = {}
): Promise<RateRow[]> {
  const supabase = createSupabaseServerClient();
  const { tier, region, category } = options;

  let query = supabase
    .from('rate_libraries')
    .select('*')
    .eq('market_code', code.toUpperCase())
    .eq('active', true)
    .order('category', { ascending: true })
    .order('item_code', { ascending: true });

  if (category) query = query.eq('category', category);
  if (tier) query = query.or(`tier.eq.${tier},tier.is.null`);
  if (region) query = query.or(`region.eq.${region},region.is.null`);

  const { data, error } = await query;
  if (error) throw new Error(`getRates(${code}): ${error.message}`);
  return (data ?? []) as RateRow[];
}
