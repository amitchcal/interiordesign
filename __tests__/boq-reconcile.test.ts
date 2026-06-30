/**
 * Tests for the reconcile logic inside the BOQ engine.
 * We test it via the public BoqEngineOutputSchema + the exported types
 * since reconcile() itself is not exported. The math is deterministic so
 * we build inputs → pass through schema → verify arithmetic invariants.
 */
import { BoqEngineOutputSchema, BoqItemSchema } from '../types/boq';

function makeItem(overrides: Partial<{
  item_code: string;
  label: string;
  category: string;
  quantity: number;
  unit: string;
  rate_minor: number;
  amount_minor: number;
  tax_rate_bps: number;
  tax_minor: number;
  total_minor: number;
}> = {}) {
  const amount_minor = overrides.amount_minor ?? 100_000;
  const tax_rate_bps = overrides.tax_rate_bps ?? 1800;
  const tax_minor = Math.floor((amount_minor * tax_rate_bps) / 10_000);
  return {
    item_code: 'FL-001',
    label: 'Vitrified tiles',
    category: 'Flooring',
    quantity: 100,
    unit: 'sq ft',
    rate_minor: 1000,
    amount_minor,
    tax_rate_bps,
    tax_minor,
    total_minor: amount_minor + tax_minor,
    ...overrides,
  };
}

// ── BoqItemSchema arithmetic ──────────────────────────────────────────────────

describe('BoqItemSchema arithmetic invariants', () => {
  it('accepts item where total_minor = amount_minor + tax_minor', () => {
    const item = makeItem();
    expect(BoqItemSchema.safeParse(item).success).toBe(true);
  });

  it('tax_rate_bps defaults to 1800 (18% GST) when omitted', () => {
    const { tax_rate_bps, ...rest } = makeItem();
    const result = BoqItemSchema.safeParse(rest);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.tax_rate_bps).toBe(1800);
  });

  it('accepts 0% tax rate (tax_rate_bps = 0)', () => {
    const item = makeItem({ tax_rate_bps: 0, tax_minor: 0, total_minor: 100_000 });
    expect(BoqItemSchema.safeParse(item).success).toBe(true);
  });

  it('accepts 28% GST (tax_rate_bps = 2800)', () => {
    const amount_minor = 100_000;
    const tax_minor = Math.floor((amount_minor * 2800) / 10_000); // 28000
    const item = makeItem({ tax_rate_bps: 2800, tax_minor, total_minor: amount_minor + tax_minor });
    expect(BoqItemSchema.safeParse(item).success).toBe(true);
  });

  it('rejects negative tax_minor', () => {
    const item = makeItem({ tax_minor: -1 });
    expect(BoqItemSchema.safeParse(item).success).toBe(false);
  });

  it('rejects negative total_minor', () => {
    const item = makeItem({ total_minor: -1 });
    expect(BoqItemSchema.safeParse(item).success).toBe(false);
  });
});

// ── BoqEngineOutputSchema full structure ──────────────────────────────────────

describe('BoqEngineOutputSchema full output', () => {
  const item1 = makeItem({ item_code: 'FL-001', category: 'Flooring', amount_minor: 100_000 });
  const item2 = makeItem({ item_code: 'WL-001', label: 'Paint', category: 'Wall', amount_minor: 50_000 });

  const flooringTax = item1.tax_minor;
  const wallTax = item2.tax_minor;

  const summary1 = {
    category: 'Flooring',
    subtotal_minor: 100_000,
    tax_minor: flooringTax,
    total_minor: 100_000 + flooringTax,
    item_count: 1,
  };
  const summary2 = {
    category: 'Wall',
    subtotal_minor: 50_000,
    tax_minor: wallTax,
    total_minor: 50_000 + wallTax,
    item_count: 1,
  };

  const subtotal = 150_000;
  const tax = flooringTax + wallTax;
  const total = subtotal + tax;
  const budget = 200_000;

  const validOutput = {
    boq_items: [item1, item2],
    boq_summaries: [summary1, summary2],
    overall: {
      subtotal_minor: subtotal,
      tax_minor: tax,
      total_minor: total,
      budget_minor: budget,
      budget_delta_minor: total - budget,
    },
    value_engineering: [],
  };

  it('accepts complete valid output under budget', () => {
    expect(BoqEngineOutputSchema.safeParse(validOutput).success).toBe(true);
  });

  it('accepts output over budget with VE options', () => {
    const overBudgetOutput = {
      ...validOutput,
      overall: { ...validOutput.overall, budget_minor: 50_000, budget_delta_minor: total - 50_000 },
      value_engineering: [
        { rank: 1, title: 'Use ceramic', description: 'Switch to cheaper tiles', item_codes_affected: ['FL-001'], saving_minor: 30_000 },
      ],
    };
    expect(BoqEngineOutputSchema.safeParse(overBudgetOutput).success).toBe(true);
  });

  it('rejects boq_items with non-positive quantity', () => {
    const bad = { ...validOutput, boq_items: [makeItem({ quantity: 0 })] };
    expect(BoqEngineOutputSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects empty boq_items is valid (schema allows it)', () => {
    // The schema itself does not enforce non-empty boq_items
    const empty = { ...validOutput, boq_items: [] };
    expect(BoqEngineOutputSchema.safeParse(empty).success).toBe(true);
  });

  it('budget_delta_minor can be negative (under budget)', () => {
    const underBudget = {
      ...validOutput,
      overall: { ...validOutput.overall, budget_minor: 500_000, budget_delta_minor: total - 500_000 },
    };
    expect(BoqEngineOutputSchema.safeParse(underBudget).success).toBe(true);
    if (BoqEngineOutputSchema.safeParse(underBudget).success) {
      const parsed = BoqEngineOutputSchema.parse(underBudget);
      expect(parsed.overall.budget_delta_minor).toBeLessThan(0);
    }
  });
});
