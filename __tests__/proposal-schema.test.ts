import {
  ProposalOutputSchema,
  ScopeItemSchema,
  BOQLineSchema,
  BOQSummarySchema,
  TimelineMilestoneSchema,
  PaymentMilestoneSchema,
  DISCLAIMER_TEXT,
} from '../lib/engines/proposal-schema';

const validBOQLine = {
  item: 'Flooring tiles',
  unit: 'sq ft',
  quantity: 100,
  rate: 80,
  amount: 8000,
  notes: '',
};

const validBOQSummary = {
  items: [validBOQLine],
  subtotal: 8000,
  contingency_pct: 10,
  contingency_amount: 800,
  total: 8800,
  currency_code: 'INR',
  currency_symbol: '₹',
};

const validProposal = {
  executive_summary: 'This proposal covers the complete interior design of your 3BHK apartment in Mumbai.',
  design_vision: 'Warm contemporary living.',
  scope_of_work: [
    { category: 'Flooring', description: 'Vitrified tiles throughout', included: true },
    { category: 'Painting', description: 'Asian Paints premium emulsion', included: true },
    { category: 'Electrical', description: 'Concealed conduit wiring', included: false },
  ],
  boq_summary: validBOQSummary,
  timeline_milestones: [
    { phase: 'Design', duration_weeks: 2, description: 'Concept and drawings' },
    { phase: 'Procurement', duration_weeks: 3, description: 'Material sourcing' },
    { phase: 'Execution', duration_weeks: 8, description: 'On-site work' },
  ],
  payment_schedule: [
    { milestone: 'On signing', percentage: 30, amount: 2640, notes: '' },
    { milestone: 'On completion', percentage: 70, amount: 6160, notes: '' },
  ],
  cover_letter: 'Dear Client, Thank you for entrusting us with your interior design project. We are delighted to present this proposal.',
  disclaimer: DISCLAIMER_TEXT,
};

// ── ScopeItemSchema ───────────────────────────────────────────────────────────

describe('ScopeItemSchema', () => {
  it('accepts valid scope item', () => {
    expect(ScopeItemSchema.safeParse({ category: 'Flooring', description: 'Tiles', included: true }).success).toBe(true);
  });

  it('rejects empty category', () => {
    expect(ScopeItemSchema.safeParse({ category: '', description: 'Tiles', included: true }).success).toBe(false);
  });

  it('rejects non-boolean included', () => {
    expect(ScopeItemSchema.safeParse({ category: 'Flooring', description: 'Tiles', included: 'yes' }).success).toBe(false);
  });
});

// ── BOQLineSchema ─────────────────────────────────────────────────────────────

describe('BOQLineSchema', () => {
  it('accepts valid BOQ line', () => {
    expect(BOQLineSchema.safeParse(validBOQLine).success).toBe(true);
  });

  it('rejects zero quantity', () => {
    expect(BOQLineSchema.safeParse({ ...validBOQLine, quantity: 0 }).success).toBe(false);
  });

  it('rejects negative rate', () => {
    expect(BOQLineSchema.safeParse({ ...validBOQLine, rate: -1 }).success).toBe(false);
  });

  it('rejects negative amount', () => {
    expect(BOQLineSchema.safeParse({ ...validBOQLine, amount: -100 }).success).toBe(false);
  });
});

// ── BOQSummarySchema ──────────────────────────────────────────────────────────

describe('BOQSummarySchema', () => {
  it('accepts valid summary', () => {
    expect(BOQSummarySchema.safeParse(validBOQSummary).success).toBe(true);
  });

  it('rejects contingency_pct > 30', () => {
    expect(BOQSummarySchema.safeParse({ ...validBOQSummary, contingency_pct: 31 }).success).toBe(false);
  });

  it('rejects zero total', () => {
    expect(BOQSummarySchema.safeParse({ ...validBOQSummary, total: 0 }).success).toBe(false);
  });

  it('rejects empty items array', () => {
    expect(BOQSummarySchema.safeParse({ ...validBOQSummary, items: [] }).success).toBe(false);
  });
});

// ── TimelineMilestoneSchema ───────────────────────────────────────────────────

describe('TimelineMilestoneSchema', () => {
  it('accepts valid milestone', () => {
    expect(TimelineMilestoneSchema.safeParse({ phase: 'Design', duration_weeks: 2, description: 'Concept' }).success).toBe(true);
  });

  it('rejects zero duration_weeks', () => {
    expect(TimelineMilestoneSchema.safeParse({ phase: 'Design', duration_weeks: 0, description: 'Concept' }).success).toBe(false);
  });

  it('rejects non-integer duration_weeks', () => {
    expect(TimelineMilestoneSchema.safeParse({ phase: 'Design', duration_weeks: 2.5, description: 'Concept' }).success).toBe(false);
  });
});

// ── PaymentMilestoneSchema ────────────────────────────────────────────────────

describe('PaymentMilestoneSchema', () => {
  it('accepts valid payment milestone', () => {
    expect(PaymentMilestoneSchema.safeParse({ milestone: 'On signing', percentage: 30, amount: 2640, notes: '' }).success).toBe(true);
  });

  it('rejects percentage > 100', () => {
    expect(PaymentMilestoneSchema.safeParse({ milestone: 'On signing', percentage: 101, amount: 2640, notes: '' }).success).toBe(false);
  });

  it('rejects percentage 0', () => {
    expect(PaymentMilestoneSchema.safeParse({ milestone: 'On signing', percentage: 0, amount: 2640, notes: '' }).success).toBe(false);
  });
});

// ── ProposalOutputSchema ──────────────────────────────────────────────────────

describe('ProposalOutputSchema', () => {
  it('accepts a complete valid proposal', () => {
    const result = ProposalOutputSchema.safeParse(validProposal);
    expect(result.success).toBe(true);
  });

  it('rejects executive_summary shorter than 20 chars', () => {
    const result = ProposalOutputSchema.safeParse({ ...validProposal, executive_summary: 'Too short' });
    expect(result.success).toBe(false);
  });

  it('rejects fewer than 3 scope_of_work items', () => {
    const result = ProposalOutputSchema.safeParse({
      ...validProposal,
      scope_of_work: [{ category: 'Flooring', description: 'Tiles', included: true }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects fewer than 3 timeline_milestones', () => {
    const result = ProposalOutputSchema.safeParse({
      ...validProposal,
      timeline_milestones: [{ phase: 'Design', duration_weeks: 2, description: 'Concept' }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects wrong disclaimer text', () => {
    const result = ProposalOutputSchema.safeParse({ ...validProposal, disclaimer: 'Wrong disclaimer.' });
    expect(result.success).toBe(false);
  });

  it('accepts correct DISCLAIMER_TEXT literal', () => {
    const result = ProposalOutputSchema.safeParse({ ...validProposal, disclaimer: DISCLAIMER_TEXT });
    expect(result.success).toBe(true);
  });

  it('rejects cover_letter shorter than 50 chars', () => {
    const result = ProposalOutputSchema.safeParse({ ...validProposal, cover_letter: 'Short.' });
    expect(result.success).toBe(false);
  });
});

// ── DISCLAIMER_TEXT ───────────────────────────────────────────────────────────

describe('DISCLAIMER_TEXT', () => {
  it('is a non-empty string', () => {
    expect(typeof DISCLAIMER_TEXT).toBe('string');
    expect(DISCLAIMER_TEXT.length).toBeGreaterThan(50);
  });

  it('mentions cost estimates', () => {
    expect(DISCLAIMER_TEXT.toLowerCase()).toContain('cost estimates');
  });
});
