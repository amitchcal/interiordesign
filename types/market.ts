export interface MarketProfile {
  id: string
  code: string
  name: string
  currency_code: string
  currency_symbol: string
  locale: string
  measurement: 'metric' | 'imperial'
  tax_label: string
  default_tax_rate: number
  tiers: string[]
  regions: string[]
  config: Record<string, unknown>
  active: boolean
  created_at: string
  updated_at: string
}

export interface RateRow {
  id: string
  market_code: string
  item_code: string
  category: string
  sub_category: string | null
  label: string
  unit: string
  tier: string | null
  region: string | null
  rate_min: number
  rate_max: number
  rate_typical: number
  notes: string | null
  active: boolean
}

export interface GetRatesOptions {
  tier?: string
  region?: string
  category?: string
}
