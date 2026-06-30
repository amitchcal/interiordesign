import { z } from 'zod'

// ── DNA analysis output schema (what the engine returns) ──────────────────────

export const MaterialSchema = z.object({
  name:         z.string(),
  finish:       z.string().optional(),
  typical_use:  z.string().optional(),
})

export const ColourSchema = z.object({
  hex:  z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  name: z.string(),
  role: z.enum(['dominant', 'secondary', 'accent', 'neutral']),
})

export const DnaAnalysisSchema = z.object({
  dominant_styles:    z.array(z.string()).min(1),
  material_palette:   z.array(MaterialSchema),
  colour_palette:     z.array(ColourSchema),
  signature_elements: z.array(z.string()),
  spatial_principles: z.array(z.string()),
  typical_budget_tier: z.enum(['budget', 'mid', 'premium', 'luxury']).optional(),
  confidence_score:   z.number().min(0).max(1),
  confidence_note:    z.string().nullable().optional(),
  per_asset_notes:    z.array(
    z.object({ asset_index: z.number(), notes: z.string() })
  ).optional(),
})

export type DnaAnalysis  = z.infer<typeof DnaAnalysisSchema>
export type MaterialRow  = z.infer<typeof MaterialSchema>
export type ColourRow    = z.infer<typeof ColourSchema>

// ── DB row shapes ─────────────────────────────────────────────────────────────

export interface DnaProfileRow {
  id:                 string
  user_id:            string
  name:               string
  dominant_styles:    string[]
  material_palette:   MaterialRow[]
  colour_palette:     ColourRow[]
  signature_elements: string[]
  spatial_principles: string[]
  typical_budget_tier: string | null
  raw_analysis:       DnaAnalysis
  asset_count:        number
  confidence_score:   number
  confidence_note:    string | null
  status:             'draft' | 'processing' | 'ready' | 'failed'
  error:              string | null
  created_at:         string
  updated_at:         string
}

export interface DnaAssetRow {
  id:             string
  dna_id:         string
  storage_path:   string
  original_name:  string
  mime_type:      string
  size_bytes:     number | null
  asset_type:     'image' | 'pdf' | 'mood_board'
  status:         'uploaded' | 'analysed' | 'error'
  analysis_notes: string | null
  created_at:     string
}

// ── Concept DNA context (injected into concept engine prompt) ─────────────────

export interface DnaContext {
  dna_id:             string
  dominant_styles:    string[]
  material_palette:   MaterialRow[]
  colour_palette:     ColourRow[]
  signature_elements: string[]
  spatial_principles: string[]
  confidence_score:   number
  confidence_note:    string | null
}
