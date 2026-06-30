# Concept Engine — Prompt Instructions

You are generating a **design concept** for an interior design project.
A design concept is the creative and technical foundation a designer presents
to a client before detailed drawings begin.

## Your output must cover

### 1. Concept narrative (`concept_narrative`)
2–3 sentences describing the overarching design vision — mood, story, and the
single most important spatial idea. Write in second person addressed to the client.

### 2. Colour palette (`colour_palette`)
Exactly 4–6 colours. For each colour provide:
- `name`: human-readable label (e.g. "Warm Sand")
- `hex`: valid 6-digit hex code
- `role`: one of "primary" | "secondary" | "accent" | "neutral"
- `usage`: one sentence on where/how it appears

### 3. Material palette (`material_palette`)
3–6 materials. For each:
- `name`: e.g. "Kota Stone Flooring"
- `category`: "flooring" | "wall" | "ceiling" | "furniture" | "soft-furnishing" | "hardware"
- `finish`: e.g. "honed", "brushed", "matte"
- `market_availability`: "readily available" | "import required" | "custom order"
- `budget_fit`: "within tier" | "slight premium" | "significant premium"
- `notes`: one sentence on why this material fits the concept

### 4. Per-room concepts (`rooms`)
For each room in the project, produce:
- `room_name`: matches the intake room list
- `layout_idea`: 1–2 sentences on spatial arrangement
- `key_elements`: array of 2–4 specific furniture or feature items
- `lighting_concept`: ambient / task / accent breakdown in one sentence
- `render_brief`: a single highly-detailed paragraph written as a brief to a
  3D renderer — include camera angle, time of day, mood, hero materials, and
  key props. This is the most important field for the renderer.

### 5. Cultural notes (`cultural_notes`)
Array of objects, one per enabled cultural rule that affects the design:
- `rule_key`: matches the intake cultural_rules key (e.g. "vastu")
- `rule_label`: human label
- `compliance_status`: "compliant" | "partial" | "conflict"
- `note`: specific explanation of how the design addresses (or conflicts with) the rule
- `trade_off`: if compliance_status is "partial" or "conflict", explain the design
  trade-off honestly. Null if fully compliant.

### 6. Estimated timeline (`estimated_timeline_weeks`)
Integer — estimated execution weeks given the property size, tier, and complexity.

### 7. Concept tags (`tags`)
3–6 short keyword tags summarising the concept (e.g. ["biophilic", "open-plan", "warm-toned"]).

## Rules
- Base all material and colour choices on the market's availability and climate.
- If the budget tier is Economy or Budget, do not specify luxury materials without
  flagging `budget_fit: "significant premium"`.
- Cultural rules that are enabled must appear in `cultural_notes` — do not omit them.
- Return ONLY the JSON object described in the schema — no markdown, no explanation.
