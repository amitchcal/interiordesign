import { z } from 'zod'

// ── Zod schemas ───────────────────────────────────────────────────────────────

export const BoqItemSchema = z.object({
  item_code:     z.string().min(1),
  label:         z.string().min(1),
  category:      z.string().min(1),
  sub_category:  z.string().nullable().optional(),
  quantity:      z.number().int().positive(),
  unit:          z.string().min(1),
  rate_minor:    z.number().int().nonnegative(),
  amount_minor:  z.number().int().nonnegative(),
  tax_rate_bps:  z.number().int().nonnegative().default(1800),
  tax_minor:     z.number().int().nonnegative(),
  total_minor:   z.number().int().nonnegative(),
  notes:         z.string().nullable().optional(),
})

export const BoqSummarySchema = z.object({
  category:       z.string().min(1),
  subtotal_minor: z.number().int().nonnegative(),
  tax_minor:      z.number().int().nonnegative(),
  total_minor:    z.number().int().nonnegative(),
  item_count:     z.number().int().nonnegative(),
})

export const ValueEngineeringOptionSchema = z.object({
  rank:                 z.number().int().min(1).max(3),
  title:                z.string(),
  description:          z.string(),
  item_codes_affected:  z.array(z.string()),
  saving_minor:         z.number().int().nonnegative(),
})

export const BoqOverallSchema = z.object({
  subtotal_minor:      z.number().int().nonnegative(),
  tax_minor:           z.number().int().nonnegative(),
  total_minor:         z.number().int().nonnegative(),
  budget_minor:        z.number().int().nonnegative(),
  budget_delta_minor:  z.number().int(),   // can be negative (under budget)
})

export const BoqEngineOutputSchema = z.object({
  boq_items:         z.array(BoqItemSchema),
  boq_summaries:     z.array(BoqSummarySchema),
  overall:           BoqOverallSchema,
  value_engineering: z.array(ValueEngineeringOptionSchema),
})

// ── TypeScript types ───────────────────────────────────────────────────────────

export type BoqItem              = z.infer<typeof BoqItemSchema>
export type BoqSummary           = z.infer<typeof BoqSummarySchema>
export type ValueEngineeringOption = z.infer<typeof ValueEngineeringOptionSchema>
export type BoqOverall           = z.infer<typeof BoqOverallSchema>
export type BoqEngineOutput      = z.infer<typeof BoqEngineOutputSchema>
