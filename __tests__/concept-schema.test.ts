import {
  ConceptOutputSchema,
  ColourSchema,
  MaterialSchema,
  RoomConceptSchema,
  CulturalNoteSchema,
} from '../lib/engines/concept-schema';

const validColour = { name: 'Ivory White', hex: '#F5F0E8', role: 'primary' as const, usage: 'Main wall colour' };
const validMaterial = {
  name: 'Italian Marble',
  category: 'flooring' as const,
  finish: 'Polished',
  market_availability: 'import required' as const,
  budget_fit: 'significant premium' as const,
  notes: 'Requires sealing every 2 years',
};
const validRoom = {
  room_name: 'Living Room',
  layout_idea: 'Open plan with defined zones for seating and entertainment.',
  key_elements: ['L-shaped sofa', 'Marble coffee table'],
  lighting_concept: 'Layered lighting with ambient, task and accent layers.',
  render_brief: 'Warm contemporary living room with cream marble floors, ivory walls, and walnut accents. Natural light from south-facing windows. Camera angle from entrance showing full seating arrangement.',
};
const validCulturalNote = {
  rule_key: 'vastu',
  rule_label: 'Vastu Shastra',
  compliance_status: 'compliant' as const,
  note: 'Main entrance faces east — compliant.',
  trade_off: null,
};

// ── ColourSchema ──────────────────────────────────────────────────────────────

describe('ColourSchema', () => {
  it('accepts valid colour', () => {
    expect(ColourSchema.safeParse(validColour).success).toBe(true);
  });

  it('rejects invalid hex (no #)', () => {
    expect(ColourSchema.safeParse({ ...validColour, hex: 'F5F0E8' }).success).toBe(false);
  });

  it('rejects invalid hex (5 chars)', () => {
    expect(ColourSchema.safeParse({ ...validColour, hex: '#F5F0E' }).success).toBe(false);
  });

  it('rejects invalid role', () => {
    expect(ColourSchema.safeParse({ ...validColour, role: 'highlight' }).success).toBe(false);
  });

  it('accepts all valid roles', () => {
    for (const role of ['primary', 'secondary', 'accent', 'neutral'] as const) {
      expect(ColourSchema.safeParse({ ...validColour, role }).success).toBe(true);
    }
  });
});

// ── MaterialSchema ────────────────────────────────────────────────────────────

describe('MaterialSchema', () => {
  it('accepts valid material', () => {
    expect(MaterialSchema.safeParse(validMaterial).success).toBe(true);
  });

  it('rejects invalid category', () => {
    expect(MaterialSchema.safeParse({ ...validMaterial, category: 'roof' }).success).toBe(false);
  });

  it('accepts all valid categories', () => {
    const cats = ['flooring', 'wall', 'ceiling', 'furniture', 'soft-furnishing', 'hardware'] as const;
    for (const category of cats) {
      expect(MaterialSchema.safeParse({ ...validMaterial, category }).success).toBe(true);
    }
  });

  it('rejects invalid market_availability', () => {
    expect(MaterialSchema.safeParse({ ...validMaterial, market_availability: 'local' }).success).toBe(false);
  });

  it('rejects invalid budget_fit', () => {
    expect(MaterialSchema.safeParse({ ...validMaterial, budget_fit: 'expensive' }).success).toBe(false);
  });
});

// ── RoomConceptSchema ─────────────────────────────────────────────────────────

describe('RoomConceptSchema', () => {
  it('accepts valid room concept', () => {
    expect(RoomConceptSchema.safeParse(validRoom).success).toBe(true);
  });

  it('rejects fewer than 2 key_elements', () => {
    expect(RoomConceptSchema.safeParse({ ...validRoom, key_elements: ['sofa'] }).success).toBe(false);
  });

  it('rejects more than 4 key_elements', () => {
    expect(RoomConceptSchema.safeParse({
      ...validRoom,
      key_elements: ['a', 'b', 'c', 'd', 'e'],
    }).success).toBe(false);
  });

  it('rejects render_brief shorter than 20 chars', () => {
    expect(RoomConceptSchema.safeParse({ ...validRoom, render_brief: 'Short brief.' }).success).toBe(false);
  });
});

// ── CulturalNoteSchema ────────────────────────────────────────────────────────

describe('CulturalNoteSchema', () => {
  it('accepts valid cultural note', () => {
    expect(CulturalNoteSchema.safeParse(validCulturalNote).success).toBe(true);
  });

  it('accepts null trade_off', () => {
    expect(CulturalNoteSchema.safeParse({ ...validCulturalNote, trade_off: null }).success).toBe(true);
  });

  it('accepts string trade_off', () => {
    expect(CulturalNoteSchema.safeParse({ ...validCulturalNote, trade_off: 'Minor adjustment needed.' }).success).toBe(true);
  });

  it('rejects invalid compliance_status', () => {
    expect(CulturalNoteSchema.safeParse({ ...validCulturalNote, compliance_status: 'unknown' }).success).toBe(false);
  });

  it('accepts all valid compliance_status values', () => {
    for (const status of ['compliant', 'partial', 'conflict'] as const) {
      expect(CulturalNoteSchema.safeParse({ ...validCulturalNote, compliance_status: status }).success).toBe(true);
    }
  });
});

// ── ConceptOutputSchema ───────────────────────────────────────────────────────

describe('ConceptOutputSchema', () => {
  const validConcept = {
    concept_narrative: 'A warm contemporary apartment blending natural textures with modern lines.',
    colour_palette: [
      validColour,
      { ...validColour, name: 'Warm Walnut', hex: '#8B6F47', role: 'secondary' as const },
      { ...validColour, name: 'Sage Green', hex: '#9CAF88', role: 'accent' as const },
      { ...validColour, name: 'Off White', hex: '#FAFAFA', role: 'neutral' as const },
    ],
    material_palette: [
      validMaterial,
      { ...validMaterial, name: 'Teak wood', category: 'furniture' as const },
      { ...validMaterial, name: 'Cotton fabric', category: 'soft-furnishing' as const },
    ],
    rooms: [validRoom],
    cultural_notes: [validCulturalNote],
    estimated_timeline_weeks: 12,
    tags: ['contemporary', 'warm', 'natural', 'minimal'],
  };

  it('accepts a complete valid concept', () => {
    expect(ConceptOutputSchema.safeParse(validConcept).success).toBe(true);
  });

  it('rejects concept_narrative shorter than 20 chars', () => {
    expect(ConceptOutputSchema.safeParse({ ...validConcept, concept_narrative: 'Too short.' }).success).toBe(false);
  });

  it('rejects fewer than 4 colours', () => {
    expect(ConceptOutputSchema.safeParse({ ...validConcept, colour_palette: [validColour, validColour, validColour] }).success).toBe(false);
  });

  it('rejects more than 6 colours', () => {
    const sevenColours = Array(7).fill(validColour);
    expect(ConceptOutputSchema.safeParse({ ...validConcept, colour_palette: sevenColours }).success).toBe(false);
  });

  it('rejects fewer than 3 materials', () => {
    expect(ConceptOutputSchema.safeParse({ ...validConcept, material_palette: [validMaterial, validMaterial] }).success).toBe(false);
  });

  it('rejects non-positive estimated_timeline_weeks', () => {
    expect(ConceptOutputSchema.safeParse({ ...validConcept, estimated_timeline_weeks: 0 }).success).toBe(false);
  });

  it('rejects fewer than 3 tags', () => {
    expect(ConceptOutputSchema.safeParse({ ...validConcept, tags: ['a', 'b'] }).success).toBe(false);
  });

  it('rejects more than 6 tags', () => {
    expect(ConceptOutputSchema.safeParse({ ...validConcept, tags: ['a','b','c','d','e','f','g'] }).success).toBe(false);
  });
});
