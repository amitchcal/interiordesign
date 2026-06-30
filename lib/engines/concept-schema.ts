import { z } from "zod";

// ── Sub-schemas ──────────────────────────────────────────────────────────────

export const ColourSchema = z.object({
  name: z.string().min(1),
  hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid 6-digit hex colour"),
  role: z.enum(["primary", "secondary", "accent", "neutral"]),
  usage: z.string().min(1),
});

export const MaterialSchema = z.object({
  name: z.string().min(1),
  category: z.enum(["flooring", "wall", "ceiling", "furniture", "soft-furnishing", "hardware"]),
  finish: z.string().min(1),
  market_availability: z.enum(["readily available", "import required", "custom order"]),
  budget_fit: z.enum(["within tier", "slight premium", "significant premium"]),
  notes: z.string().min(1),
});

export const RoomConceptSchema = z.object({
  room_name: z.string().min(1),
  layout_idea: z.string().min(1),
  key_elements: z.array(z.string()).min(2).max(4),
  lighting_concept: z.string().min(1),
  render_brief: z.string().min(20),
});

export const CulturalNoteSchema = z.object({
  rule_key: z.string().min(1),
  rule_label: z.string().min(1),
  compliance_status: z.enum(["compliant", "partial", "conflict"]),
  note: z.string().min(1),
  trade_off: z.string().nullable(),
});

// ── Root concept schema ──────────────────────────────────────────────────────

export const ConceptOutputSchema = z.object({
  concept_narrative: z.string().min(20),
  colour_palette: z.array(ColourSchema).min(4).max(6),
  material_palette: z.array(MaterialSchema).min(3).max(6),
  rooms: z.array(RoomConceptSchema).min(1),
  cultural_notes: z.array(CulturalNoteSchema),
  estimated_timeline_weeks: z.number().int().positive(),
  tags: z.array(z.string()).min(3).max(6),
});

export type ConceptOutput = z.infer<typeof ConceptOutputSchema>;
export type ColourEntry = z.infer<typeof ColourSchema>;
export type MaterialEntry = z.infer<typeof MaterialSchema>;
export type RoomConcept = z.infer<typeof RoomConceptSchema>;
export type CulturalNote = z.infer<typeof CulturalNoteSchema>;
