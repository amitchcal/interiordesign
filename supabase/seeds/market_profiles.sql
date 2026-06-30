-- Seed: market_profiles for IN and US
-- Safe to re-run (upsert on conflict)

insert into market_profiles (
  code, name, currency_code, currency_symbol, locale,
  measurement, tax_label, default_tax_rate,
  tiers, regions, config
) values
(
  'IN',
  'India',
  'INR',
  '₹',
  'en-IN',
  'metric',
  'GST',
  18.00,
  '["budget","mid","premium","luxury"]',
  '["metro","tier2","tier3"]',
  '{
    "area_unit": "sqft",
    "default_region": "metro",
    "default_tier": "mid",
    "gst_rates": {
      "works_contract": 18,
      "goods": 28,
      "services": 18
    },
    "popular_cities": {
      "metro": ["Mumbai","Delhi","Bengaluru","Hyderabad","Chennai","Kolkata","Pune","Ahmedabad"],
      "tier2": ["Jaipur","Lucknow","Chandigarh","Indore","Surat","Nagpur","Vadodara","Coimbatore"],
      "tier3": ["Agra","Varanasi","Mysuru","Tiruchirappalli","Rajkot","Jodhpur","Raipur","Guwahati"]
    },
    "payment_note": "Rates exclusive of GST unless stated"
  }'
),
(
  'US',
  'United States',
  'USD',
  '$',
  'en-US',
  'imperial',
  'Sales Tax',
  8.00,
  '["budget","mid","premium","luxury"]',
  '["urban","suburban","rural"]',
  '{
    "area_unit": "sqft",
    "default_region": "urban",
    "default_tier": "mid",
    "tax_note": "Sales tax varies by state; 8% used as blended estimate",
    "popular_cities": {
      "urban":    ["New York","Los Angeles","Chicago","Houston","Phoenix","Philadelphia"],
      "suburban": ["Naperville","Scottsdale","Plano","Bellevue","Henderson","Chandler"],
      "rural":    ["Bozeman","Asheville","Burlington","Santa Fe","Flagstaff","Missoula"]
    },
    "payment_note": "Rates exclusive of sales tax and contractor markup"
  }'
)
on conflict (code) do update set
  name             = excluded.name,
  currency_code    = excluded.currency_code,
  currency_symbol  = excluded.currency_symbol,
  locale           = excluded.locale,
  measurement      = excluded.measurement,
  tax_label        = excluded.tax_label,
  default_tax_rate = excluded.default_tax_rate,
  tiers            = excluded.tiers,
  regions          = excluded.regions,
  config           = excluded.config,
  updated_at       = now();
