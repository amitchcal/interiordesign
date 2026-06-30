import { z } from "zod";

export const ScopeItemSchema = z.object({
  category: z.string().min(1),
  description: z.string().min(1),
  included: z.boolean(),
});

export const BOQLineSchema = z.object({
  item: z.string().min(1),
  unit: z.string().min(1),
  quantity: z.number().positive(),
  rate: z.number().nonnegative(),
  amount: z.number().nonnegative(),
  notes: z.string(),
});

export const BOQSummarySchema = z.object({
  items: z.array(BOQLineSchema).min(1),
  subtotal: z.number().nonnegative(),
  contingency_pct: z.number().int().min(0).max(30),
  contingency_amount: z.number().nonnegative(),
  total: z.number().positive(),
  currency_code: z.string().min(1),
  currency_symbol: z.string().min(1),
});

export const TimelineMilestoneSchema = z.object({
  phase: z.string().min(1),
  duration_weeks: z.number().int().positive(),
  description: z.string().min(1),
});

export const PaymentMilestoneSchema = z.object({
  milestone: z.string().min(1),
  percentage: z.number().int().min(1).max(100),
  amount: z.number().nonnegative(),
  notes: z.string(),
});

const DISCLAIMER_TEXT =
  "The cost estimates in this proposal are indicative and based on prevailing market " +
  "rates at the time of preparation. Actual costs may vary subject to material " +
  "availability, site conditions, contractor quotes, and market fluctuations. All " +
  "quantities and rates are subject to revision upon detailed measurement and final " +
  "specification. This proposal does not constitute a contract. A formal agreement " +
  "will be executed separately prior to commencement of work. The designer's " +
  "liability is limited to the scope of professional services described herein.";

export const ProposalOutputSchema = z.object({
  executive_summary: z.string().min(20),
  design_vision: z.string().min(10),
  scope_of_work: z.array(ScopeItemSchema).min(3),
  boq_summary: BOQSummarySchema,
  timeline_milestones: z.array(TimelineMilestoneSchema).min(3),
  payment_schedule: z.array(PaymentMilestoneSchema).min(2),
  cover_letter: z.string().min(50),
  disclaimer: z.literal(DISCLAIMER_TEXT),
});

export type ProposalOutput = z.infer<typeof ProposalOutputSchema>;
export type BOQLine = z.infer<typeof BOQLineSchema>;
export type BOQSummary = z.infer<typeof BOQSummarySchema>;
export type ScopeItem = z.infer<typeof ScopeItemSchema>;
export type TimelineMilestone = z.infer<typeof TimelineMilestoneSchema>;
export type PaymentMilestone = z.infer<typeof PaymentMilestoneSchema>;

export { DISCLAIMER_TEXT };
