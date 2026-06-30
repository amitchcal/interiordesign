import { getMarket, MARKET_PROFILES, MARKET_LIST, DESIGN_STYLES, PROPERTY_TYPES, FREE_PROJECT_LIMIT } from '../lib/market-profiles';

describe('getMarket', () => {
  it('returns the correct profile for IN', () => {
    const market = getMarket('IN');
    expect(market.id).toBe('IN');
    expect(market.currencyCode).toBe('INR');
    expect(market.currencySymbol).toBe('₹');
    expect(market.areaUnit).toBe('sq ft');
  });

  it('returns the correct profile for US', () => {
    const market = getMarket('US');
    expect(market.id).toBe('US');
    expect(market.currencyCode).toBe('USD');
    expect(market.currencySymbol).toBe('$');
  });

  it('returns the correct profile for UK', () => {
    const market = getMarket('UK');
    expect(market.currencyCode).toBe('GBP');
    expect(market.currencySymbol).toBe('£');
    expect(market.areaUnit).toBe('m²');
  });

  it('returns the correct profile for AE', () => {
    const market = getMarket('AE');
    expect(market.currencyCode).toBe('AED');
  });

  it('returns the correct profile for SG', () => {
    const market = getMarket('SG');
    expect(market.currencyCode).toBe('SGD');
  });

  it('all markets have required fields', () => {
    for (const market of MARKET_LIST) {
      expect(market.id).toBeTruthy();
      expect(market.label).toBeTruthy();
      expect(market.currencyCode).toBeTruthy();
      expect(market.currencySymbol).toBeTruthy();
      expect(market.areaUnit).toBeTruthy();
      expect(Array.isArray(market.tiers)).toBe(true);
      expect(market.tiers.length).toBeGreaterThan(0);
      expect(Array.isArray(market.culturalRules)).toBe(true);
    }
  });
});

describe('MARKET_PROFILES', () => {
  it('has exactly 5 markets', () => {
    expect(Object.keys(MARKET_PROFILES).length).toBe(5);
  });

  it('IN has vastu and pooja_room cultural rules enabled by default', () => {
    const inRules = MARKET_PROFILES.IN.culturalRules;
    const vastu = inRules.find(r => r.key === 'vastu');
    const pooja = inRules.find(r => r.key === 'pooja_room');
    expect(vastu?.defaultEnabled).toBe(true);
    expect(pooja?.defaultEnabled).toBe(true);
  });

  it('AE has majlis and prayer_room rules enabled by default', () => {
    const aeRules = MARKET_PROFILES.AE.culturalRules;
    const majlis = aeRules.find(r => r.key === 'majlis');
    const prayer = aeRules.find(r => r.key === 'prayer_room');
    expect(majlis?.defaultEnabled).toBe(true);
    expect(prayer?.defaultEnabled).toBe(true);
  });
});

describe('DESIGN_STYLES', () => {
  it('is a non-empty array of strings', () => {
    expect(Array.isArray(DESIGN_STYLES)).toBe(true);
    expect(DESIGN_STYLES.length).toBeGreaterThan(5);
    DESIGN_STYLES.forEach(s => expect(typeof s).toBe('string'));
  });

  it('contains Modern and Minimalist', () => {
    expect(DESIGN_STYLES).toContain('Modern');
    expect(DESIGN_STYLES).toContain('Minimalist');
  });
});

describe('PROPERTY_TYPES', () => {
  it('has Residential category with Apartment', () => {
    expect(PROPERTY_TYPES['Residential']).toContain('Apartment');
  });

  it('has Commercial category', () => {
    expect(Array.isArray(PROPERTY_TYPES['Commercial'])).toBe(true);
    expect(PROPERTY_TYPES['Commercial'].length).toBeGreaterThan(0);
  });
});

describe('FREE_PROJECT_LIMIT', () => {
  it('is a positive integer', () => {
    expect(typeof FREE_PROJECT_LIMIT).toBe('number');
    expect(FREE_PROJECT_LIMIT).toBeGreaterThan(0);
    expect(Number.isInteger(FREE_PROJECT_LIMIT)).toBe(true);
  });
});
