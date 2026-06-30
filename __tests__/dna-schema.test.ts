import { DnaAnalysisSchema } from '../types/dna';

const validDna = {
  dominant_styles: ['Contemporary', 'Minimalist'],
  material_palette: [
    { name: 'Italian Marble', finish: 'Polished', typical_use: 'Flooring' },
    { name: 'Walnut Wood', finish: 'Matte', typical_use: 'Furniture' },
  ],
  colour_palette: [
    { hex: '#F5F0E8', name: 'Ivory White', role: 'dominant' as const },
    { hex: '#8B6F47', name: 'Warm Walnut', role: 'secondary' as const },
    { hex: '#9CAF88', name: 'Sage Green', role: 'accent' as const },
  ],
  signature_elements: ['Statement lighting', 'Open shelving'],
  spatial_principles: ['Maximise natural light', 'Define zones'],
  typical_budget_tier: 'premium' as const,
  confidence_score: 0.85,
  confidence_note: 'High confidence based on 5 reference images.',
};

describe('DnaAnalysisSchema', () => {
  it('accepts a complete valid DNA analysis', () => {
    expect(DnaAnalysisSchema.safeParse(validDna).success).toBe(true);
  });

  it('requires at least 1 dominant style', () => {
    expect(DnaAnalysisSchema.safeParse({ ...validDna, dominant_styles: [] }).success).toBe(false);
  });

  it('rejects invalid colour hex (no #)', () => {
    const bad = {
      ...validDna,
      colour_palette: [{ hex: 'F5F0E8', name: 'Ivory', role: 'dominant' as const }],
    };
    expect(DnaAnalysisSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects invalid colour role', () => {
    const bad = {
      ...validDna,
      colour_palette: [{ hex: '#F5F0E8', name: 'Ivory', role: 'highlight' }],
    };
    expect(DnaAnalysisSchema.safeParse(bad).success).toBe(false);
  });

  it('accepts all valid colour roles', () => {
    for (const role of ['dominant', 'secondary', 'accent', 'neutral'] as const) {
      const palette = [{ hex: '#F5F0E8', name: 'Test', role }];
      expect(DnaAnalysisSchema.safeParse({ ...validDna, colour_palette: palette }).success).toBe(true);
    }
  });

  it('rejects confidence_score > 1', () => {
    expect(DnaAnalysisSchema.safeParse({ ...validDna, confidence_score: 1.1 }).success).toBe(false);
  });

  it('rejects confidence_score < 0', () => {
    expect(DnaAnalysisSchema.safeParse({ ...validDna, confidence_score: -0.1 }).success).toBe(false);
  });

  it('accepts confidence_score at boundaries (0 and 1)', () => {
    expect(DnaAnalysisSchema.safeParse({ ...validDna, confidence_score: 0 }).success).toBe(true);
    expect(DnaAnalysisSchema.safeParse({ ...validDna, confidence_score: 1 }).success).toBe(true);
  });

  it('rejects invalid budget_tier', () => {
    expect(DnaAnalysisSchema.safeParse({ ...validDna, typical_budget_tier: 'cheap' }).success).toBe(false);
  });

  it('accepts all valid budget tiers', () => {
    for (const tier of ['budget', 'mid', 'premium', 'luxury'] as const) {
      expect(DnaAnalysisSchema.safeParse({ ...validDna, typical_budget_tier: tier }).success).toBe(true);
    }
  });

  it('typical_budget_tier is optional', () => {
    const { typical_budget_tier, ...rest } = validDna;
    expect(DnaAnalysisSchema.safeParse(rest).success).toBe(true);
  });

  it('confidence_note can be null', () => {
    expect(DnaAnalysisSchema.safeParse({ ...validDna, confidence_note: null }).success).toBe(true);
  });

  it('material finish and typical_use are optional', () => {
    const palette = [{ name: 'Bare Material' }];
    expect(DnaAnalysisSchema.safeParse({ ...validDna, material_palette: palette }).success).toBe(true);
  });

  it('accepts per_asset_notes array', () => {
    const with_notes = {
      ...validDna,
      per_asset_notes: [
        { asset_index: 0, notes: 'Warm lighting visible' },
        { asset_index: 1, notes: 'Minimalist layout' },
      ],
    };
    expect(DnaAnalysisSchema.safeParse(with_notes).success).toBe(true);
  });
});
