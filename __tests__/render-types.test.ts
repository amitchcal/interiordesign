/**
 * Tests for RenderBrief shape, RenderStatus values, and DB row type contracts.
 * Does not call any real API — pure type/shape validation.
 */
import type { RenderBrief, RenderStatus, RenderJobRow, DispatchResult, PollResult } from '../types/render';

const VALID_STATUSES: RenderStatus[] = ['queued', 'dispatched', 'processing', 'done', 'failed'];

// ── RenderBrief ───────────────────────────────────────────────────────────────

describe('RenderBrief shape', () => {
  it('accepts a complete brief', () => {
    const brief: RenderBrief = {
      room: 'living_room',
      room_label: 'Living Room',
      style_preference: 'Contemporary',
      space_type: 'Apartment',
      total_area_sqft: 1200,
      location_city: 'Mumbai',
      cultural_overrides: { vastu: true },
      boq_highlights: ['Marble flooring', 'Walnut shelves'],
      mood: 'warm and cosy',
      extra_instructions: 'Show south-facing windows.',
    };
    expect(brief.room).toBe('living_room');
    expect(brief.boq_highlights?.length).toBe(2);
  });

  it('accepts style_preference as an array', () => {
    const brief: RenderBrief = {
      room: 'bedroom',
      room_label: 'Master Bedroom',
      style_preference: ['Modern', 'Japandi'],
      space_type: 'Villa',
      total_area_sqft: 400,
      location_city: 'Bangalore',
    };
    expect(Array.isArray(brief.style_preference)).toBe(true);
  });

  it('accepts brief with no optional fields', () => {
    const brief: RenderBrief = {
      room: 'kitchen',
      room_label: 'Kitchen',
      style_preference: 'Modern',
      space_type: 'Apartment',
      total_area_sqft: 120,
      location_city: 'Delhi',
    };
    expect(brief.cultural_overrides).toBeUndefined();
    expect(brief.boq_highlights).toBeUndefined();
    expect(brief.mood).toBeUndefined();
  });
});

// ── RenderStatus values ───────────────────────────────────────────────────────

describe('RenderStatus', () => {
  it('all expected status values are defined', () => {
    expect(VALID_STATUSES).toContain('queued');
    expect(VALID_STATUSES).toContain('dispatched');
    expect(VALID_STATUSES).toContain('processing');
    expect(VALID_STATUSES).toContain('done');
    expect(VALID_STATUSES).toContain('failed');
  });

  it('has exactly 5 status values', () => {
    expect(VALID_STATUSES.length).toBe(5);
  });
});

// ── DispatchResult ────────────────────────────────────────────────────────────

describe('DispatchResult', () => {
  it('has externalJobId as a string', () => {
    const result: DispatchResult = { externalJobId: 'job-123' };
    expect(typeof result.externalJobId).toBe('string');
  });
});

// ── PollResult ────────────────────────────────────────────────────────────────

describe('PollResult', () => {
  it('processing result has no output_url', () => {
    const result: PollResult = { status: 'processing' };
    expect(result.output_url).toBeUndefined();
  });

  it('done result has output_url', () => {
    const result: PollResult = {
      status: 'done',
      output_url: 'https://cdn.example.com/render/abc.jpg',
    };
    expect(result.output_url).toMatch(/^https?:\/\//);
  });

  it('failed result can carry error message', () => {
    const result: PollResult = { status: 'failed', error: 'Timeout after 60s' };
    expect(result.error).toBeTruthy();
  });
});

// ── RenderJobRow ──────────────────────────────────────────────────────────────

describe('RenderJobRow', () => {
  const now = new Date().toISOString();
  const row: RenderJobRow = {
    id: 'rrr-111',
    project_id: 'proj-222',
    room: 'living_room',
    provider: 'stub',
    brief: {
      room: 'living_room',
      room_label: 'Living Room',
      style_preference: 'Modern',
      space_type: 'Apartment',
      total_area_sqft: 800,
      location_city: 'Chennai',
    },
    external_job_id: 'stub-12345',
    status: 'done',
    output_url: 'https://placehold.co/1920x1080',
    error: null,
    dispatched_at: now,
    completed_at: now,
    created_at: now,
    updated_at: now,
  };

  it('has all required fields', () => {
    expect(row.id).toBeTruthy();
    expect(row.project_id).toBeTruthy();
    expect(row.provider).toBeTruthy();
    expect(row.status).toBe('done');
  });

  it('external_job_id can be null (before dispatch)', () => {
    const pending: RenderJobRow = { ...row, external_job_id: null, status: 'queued', dispatched_at: null, completed_at: null };
    expect(pending.external_job_id).toBeNull();
  });

  it('output_url can be null (before completion)', () => {
    const pending: RenderJobRow = { ...row, output_url: null, status: 'processing' };
    expect(pending.output_url).toBeNull();
  });
});
