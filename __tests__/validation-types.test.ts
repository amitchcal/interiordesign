/**
 * Tests for validation types and the pure logic of ValidationResult.
 * runValidation() calls Claude API so we test only the type contracts
 * and any pure helper logic here.
 */
import type {
  ValidationResult,
  ProjectIntake,
  CulturalOverrides,
  MissingField,
  CulturalConfirmation,
} from '../types/validation';

// ── Type shape guards ─────────────────────────────────────────────────────────

function isValidationResult(v: unknown): v is ValidationResult {
  if (typeof v !== 'object' || v === null) return false;
  const obj = v as Record<string, unknown>;
  return (
    typeof obj.valid === 'boolean' &&
    Array.isArray(obj.missing) &&
    Array.isArray(obj.cultural_confirmations) &&
    typeof obj.summary === 'string'
  );
}

function isMissingField(v: unknown): v is MissingField {
  if (typeof v !== 'object' || v === null) return false;
  const obj = v as Record<string, unknown>;
  return typeof obj.field === 'string' && typeof obj.message === 'string';
}

function isCulturalConfirmation(v: unknown): v is CulturalConfirmation {
  if (typeof v !== 'object' || v === null) return false;
  const obj = v as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.label === 'string' &&
    typeof obj.default === 'boolean' &&
    (obj.current === null || typeof obj.current === 'boolean') &&
    typeof obj.requires_confirmation === 'boolean'
  );
}

describe('ValidationResult type shape', () => {
  const validResult: ValidationResult = {
    valid: true,
    missing: [],
    cultural_confirmations: [],
    summary: 'All fields provided.',
  };

  it('accepts a complete valid result', () => {
    expect(isValidationResult(validResult)).toBe(true);
  });

  it('valid = false when missing fields exist', () => {
    const result: ValidationResult = {
      ...validResult,
      valid: false,
      missing: [{ field: 'total_area_sqft', message: 'Area is required.' }],
    };
    expect(result.valid).toBe(false);
    expect(result.missing.length).toBeGreaterThan(0);
    expect(isMissingField(result.missing[0])).toBe(true);
  });

  it('cultural_confirmations can have null current (not yet answered)', () => {
    const confirmation: CulturalConfirmation = {
      id: 'vastu',
      label: 'Vastu Shastra',
      default: true,
      current: null,
      requires_confirmation: true,
    };
    expect(isCulturalConfirmation(confirmation)).toBe(true);
    expect(confirmation.current).toBeNull();
  });

  it('cultural_confirmations can have boolean current (answered)', () => {
    const confirmation: CulturalConfirmation = {
      id: 'vastu',
      label: 'Vastu Shastra',
      default: true,
      current: true,
      requires_confirmation: true,
    };
    expect(isCulturalConfirmation(confirmation)).toBe(true);
    expect(confirmation.current).toBe(true);
  });
});

// ── ProjectIntake flexibility ─────────────────────────────────────────────────

describe('ProjectIntake type', () => {
  it('accepts all known fields', () => {
    const intake: ProjectIntake = {
      project_name: 'Mumbai 3BHK',
      space_type: 'Apartment',
      total_area_sqft: 1200,
      budget_inr: 5_000_000,
      location_city: 'Mumbai',
      style_preference: ['Contemporary', 'Minimalist'],
      occupants: '2 adults, 1 child',
      timeline_weeks: 16,
    };
    expect(typeof intake.project_name).toBe('string');
    expect(Array.isArray(intake.style_preference)).toBe(true);
  });

  it('accepts style_preference as a single string', () => {
    const intake: ProjectIntake = {
      space_type: 'Villa',
      style_preference: 'Modern',
    };
    expect(typeof intake.style_preference).toBe('string');
  });

  it('accepts extra unknown fields via index signature', () => {
    const intake: ProjectIntake = {
      custom_field: 'anything',
      another_field: 42,
    };
    expect(intake.custom_field).toBe('anything');
  });

  it('accepts empty intake (all fields optional)', () => {
    const intake: ProjectIntake = {};
    expect(Object.keys(intake).length).toBe(0);
  });
});

// ── CulturalOverrides ─────────────────────────────────────────────────────────

describe('CulturalOverrides', () => {
  it('is a record of string → boolean', () => {
    const overrides: CulturalOverrides = {
      vastu: true,
      pooja_room: false,
      feng_shui: true,
    };
    expect(overrides.vastu).toBe(true);
    expect(overrides.pooja_room).toBe(false);
  });

  it('can be empty', () => {
    const overrides: CulturalOverrides = {};
    expect(Object.keys(overrides).length).toBe(0);
  });
});

// ── Pure validation logic (simulating what runValidation does post-API) ────────

describe('ValidationResult.valid derivation logic', () => {
  function deriveValid(result: ValidationResult): boolean {
    const allConfirmed = result.cultural_confirmations
      .filter(c => c.requires_confirmation)
      .every(c => c.current !== null);
    return result.missing.length === 0 && allConfirmed;
  }

  it('valid = true when no missing and all confirmations answered', () => {
    const result: ValidationResult = {
      valid: false, // raw from LLM
      missing: [],
      cultural_confirmations: [
        { id: 'vastu', label: 'Vastu', default: true, current: true, requires_confirmation: true },
      ],
      summary: '',
    };
    expect(deriveValid(result)).toBe(true);
  });

  it('valid = false when confirmation is still null', () => {
    const result: ValidationResult = {
      valid: true, // wrong from LLM
      missing: [],
      cultural_confirmations: [
        { id: 'vastu', label: 'Vastu', default: true, current: null, requires_confirmation: true },
      ],
      summary: '',
    };
    expect(deriveValid(result)).toBe(false);
  });

  it('valid = false when missing fields even if confirmations answered', () => {
    const result: ValidationResult = {
      valid: true,
      missing: [{ field: 'space_type', message: 'Required.' }],
      cultural_confirmations: [
        { id: 'vastu', label: 'Vastu', default: true, current: true, requires_confirmation: true },
      ],
      summary: '',
    };
    expect(deriveValid(result)).toBe(false);
  });

  it('non-required confirmations do not block valid', () => {
    const result: ValidationResult = {
      valid: false,
      missing: [],
      cultural_confirmations: [
        { id: 'feng_shui', label: 'Feng Shui', default: false, current: null, requires_confirmation: false },
      ],
      summary: '',
    };
    expect(deriveValid(result)).toBe(true);
  });
});
