import {
  BoqItemSchema,
  BoqSummarySchema,
  BoqOverallSchema,
  BoqEngineOutputSchema,
  ValueEngineeringOptionSchema,
} from '../types/boq';

const validItem = {
  item_code: 'FL-001',
  label: 'Vitrified tiles 800x800',
  category: 'Flooring',
  sub_category: 'Tiles',
  quantity: 120,
  unit: 'sq ft',
  rate_minor: 8000,
  amount_minor: 960000,
  tax_rate_bps: 1800,
  tax_minor: 172800,
  total_minor: 1132800,
  notes: '600x600 anti-skid',
};

const validSummary = {
  category: 'Flooring',
  subtotal_minor: 960000,
  tax_minor: 172800,
  total_minor: 1132800,
  item_count: 1,
};

const validOverall = {
  subtotal_minor: 960000,
  tax_minor: 172800,
  total_minor: 1132800,
  budget_minor: 1500000,
  budget_delta_minor: -367200,
};

const validVE = {
  rank: 1,
  title: 'Switch to ceramic tiles',
  description: 'Use 600x600 ceramic instead of vitrified',
  item_codes_affected: ['FL-001'],
  saving_minor: 200000,
};

// ── BoqItemSchema ─────────────────────────────────────────────────────────────

describe('BoqItemSchema', () => {
  it('accepts a valid item', () => {
    const result = BoqItemSchema.safeParse(validItem);
    expect(result.success).toBe(true);
  });

  it('rejects zero quantity', () => {
    const result = BoqItemSchema.safeParse({ ...validItem, quantity: 0 });
    expect(result.success).toBe(false);
  });

  it('rejects negative rate_minor', () => {
    const result = BoqItemSchema.safeParse({ ...validItem, rate_minor: -1 });
    expect(result.success).toBe(false);
  });

  it('accepts null sub_category', () => {
    const result = BoqItemSchema.safeParse({ ...validItem, sub_category: null });
    expect(result.success).toBe(true);
  });

  it('accepts missing notes (optional)', () => {
    const { notes, ...rest } = validItem;
    const result = BoqItemSchema.safeParse(rest);
    expect(result.success).toBe(true);
  });

  it('defaults tax_rate_bps to 1800 when omitted', () => {
    const { tax_rate_bps, ...rest } = validItem;
    const result = BoqItemSchema.safeParse(rest);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.tax_rate_bps).toBe(1800);
  });

  it('rejects empty item_code', () => {
    const result = BoqItemSchema.safeParse({ ...validItem, item_code: '' });
    expect(result.success).toBe(false);
  });

  it('rejects negative amount_minor', () => {
    const result = BoqItemSchema.safeParse({ ...validItem, amount_minor: -100 });
    expect(result.success).toBe(false);
  });
});

// ── BoqSummarySchema ──────────────────────────────────────────────────────────

describe('BoqSummarySchema', () => {
  it('accepts a valid summary', () => {
    expect(BoqSummarySchema.safeParse(validSummary).success).toBe(true);
  });

  it('rejects empty category', () => {
    expect(BoqSummarySchema.safeParse({ ...validSummary, category: '' }).success).toBe(false);
  });

  it('rejects negative item_count', () => {
    expect(BoqSummarySchema.safeParse({ ...validSummary, item_count: -1 }).success).toBe(false);
  });
});

// ── BoqOverallSchema ──────────────────────────────────────────────────────────

describe('BoqOverallSchema', () => {
  it('accepts a valid overall with negative budget_delta (under budget)', () => {
    expect(BoqOverallSchema.safeParse(validOverall).success).toBe(true);
  });

  it('accepts positive budget_delta (over budget)', () => {
    expect(BoqOverallSchema.safeParse({ ...validOverall, budget_delta_minor: 50000 }).success).toBe(true);
  });

  it('rejects negative total_minor', () => {
    expect(BoqOverallSchema.safeParse({ ...validOverall, total_minor: -1 }).success).toBe(false);
  });
});

// ── ValueEngineeringOptionSchema ──────────────────────────────────────────────

describe('ValueEngineeringOptionSchema', () => {
  it('accepts valid VE option', () => {
    expect(ValueEngineeringOptionSchema.safeParse(validVE).success).toBe(true);
  });

  it('rejects rank > 3', () => {
    expect(ValueEngineeringOptionSchema.safeParse({ ...validVE, rank: 4 }).success).toBe(false);
  });

  it('rejects rank < 1', () => {
    expect(ValueEngineeringOptionSchema.safeParse({ ...validVE, rank: 0 }).success).toBe(false);
  });

  it('rejects negative saving_minor', () => {
    expect(ValueEngineeringOptionSchema.safeParse({ ...validVE, saving_minor: -100 }).success).toBe(false);
  });
});

// ── BoqEngineOutputSchema ─────────────────────────────────────────────────────

describe('BoqEngineOutputSchema', () => {
  it('accepts a full valid output', () => {
    const output = {
      boq_items: [validItem],
      boq_summaries: [validSummary],
      overall: validOverall,
      value_engineering: [validVE],
    };
    expect(BoqEngineOutputSchema.safeParse(output).success).toBe(true);
  });

  it('accepts empty value_engineering (under budget)', () => {
    const output = {
      boq_items: [validItem],
      boq_summaries: [validSummary],
      overall: validOverall,
      value_engineering: [],
    };
    expect(BoqEngineOutputSchema.safeParse(output).success).toBe(true);
  });

  it('rejects missing boq_items', () => {
    const output = { boq_summaries: [validSummary], overall: validOverall, value_engineering: [] };
    expect(BoqEngineOutputSchema.safeParse(output).success).toBe(false);
  });
});
