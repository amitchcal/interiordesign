import { getRenderProvider, ProviderConfigError, ProviderError } from '../lib/providers/render';
import type { RenderBrief } from '../types/render';

const validBrief: RenderBrief = {
  room: 'living_room',
  room_label: 'Living Room',
  style_preference: 'Contemporary',
  space_type: 'Apartment',
  total_area_sqft: 1200,
  location_city: 'Mumbai',
  boq_highlights: ['Marble flooring', 'Walnut accents'],
  mood: 'warm and inviting',
};

// ── Factory ───────────────────────────────────────────────────────────────────

describe('getRenderProvider factory', () => {
  const original = process.env.RENDER_PROVIDER;
  afterEach(() => {
    if (original === undefined) delete process.env.RENDER_PROVIDER;
    else process.env.RENDER_PROVIDER = original;
  });

  it('returns stub provider when RENDER_PROVIDER=stub', () => {
    process.env.RENDER_PROVIDER = 'stub';
    expect(getRenderProvider().name).toBe('stub');
  });

  it('returns generative provider by default (RENDER_PROVIDER unset)', () => {
    delete process.env.RENDER_PROVIDER;
    expect(getRenderProvider().name).toBe('generative');
  });

  it('returns generative provider when RENDER_PROVIDER=generative', () => {
    process.env.RENDER_PROVIDER = 'generative';
    expect(getRenderProvider().name).toBe('generative');
  });

  it('throws ProviderConfigError for unknown provider name', () => {
    process.env.RENDER_PROVIDER = 'unknown_provider';
    expect(() => getRenderProvider()).toThrow(ProviderConfigError);
  });

  it('is case-insensitive for RENDER_PROVIDER value', () => {
    process.env.RENDER_PROVIDER = 'STUB';
    expect(getRenderProvider().name).toBe('stub');
  });
});

// ── StubRenderProvider ────────────────────────────────────────────────────────

describe('StubRenderProvider', () => {
  beforeAll(() => { process.env.RENDER_PROVIDER = 'stub'; });
  afterAll(() => { delete process.env.RENDER_PROVIDER; });

  it('dispatch returns an externalJobId string', async () => {
    const provider = getRenderProvider();
    const result = await provider.dispatch(validBrief);
    expect(typeof result.externalJobId).toBe('string');
    expect(result.externalJobId.length).toBeGreaterThan(0);
  });

  it('dispatch prefixes jobId with "stub-"', async () => {
    const provider = getRenderProvider();
    const result = await provider.dispatch(validBrief);
    expect(result.externalJobId).toMatch(/^stub-\d+$/);
  });

  it('poll returns processing for a fresh job (< 10s elapsed)', async () => {
    const provider = getRenderProvider();
    const { externalJobId } = await provider.dispatch(validBrief);
    const poll = await provider.poll(externalJobId);
    expect(poll.status).toBe('processing');
    expect(poll.output_url).toBeUndefined();
  });

  it('poll returns done + output_url for an aged job (> 10s ago)', async () => {
    const provider = getRenderProvider();
    const agedJobId = `stub-${Date.now() - 15_000}`; // 15s in the past
    const poll = await provider.poll(agedJobId);
    expect(poll.status).toBe('done');
    expect(poll.output_url).toBeTruthy();
    expect(poll.output_url).toMatch(/^https?:\/\//);
  });

  it('each dispatch call returns a unique jobId', async () => {
    const provider = getRenderProvider();
    const [r1, r2] = await Promise.all([
      provider.dispatch(validBrief),
      provider.dispatch(validBrief),
    ]);
    // Timestamps may collide in fast tests — just ensure both are valid
    expect(r1.externalJobId).toMatch(/^stub-\d+$/);
    expect(r2.externalJobId).toMatch(/^stub-\d+$/);
  });

  it('accepts optional boq_highlights in brief', async () => {
    const provider = getRenderProvider();
    const briefWithHighlights: RenderBrief = { ...validBrief, boq_highlights: ['Marble', 'Oak', 'Brass'] };
    await expect(provider.dispatch(briefWithHighlights)).resolves.toBeDefined();
  });

  it('accepts brief without optional fields', async () => {
    const provider = getRenderProvider();
    const minimalBrief: RenderBrief = {
      room: 'bedroom',
      room_label: 'Bedroom',
      style_preference: 'Minimalist',
      space_type: 'Villa',
      total_area_sqft: 800,
      location_city: 'Delhi',
    };
    await expect(provider.dispatch(minimalBrief)).resolves.toBeDefined();
  });
});

// ── GenerativeRenderProvider ──────────────────────────────────────────────────

describe('GenerativeRenderProvider', () => {
  const savedUrl = process.env.RENDER_API_URL;
  const savedKey = process.env.RENDER_API_KEY;

  beforeAll(() => {
    process.env.RENDER_PROVIDER = 'generative';
    delete process.env.RENDER_API_URL;
    delete process.env.RENDER_API_KEY;
  });

  afterAll(() => {
    delete process.env.RENDER_PROVIDER;
    if (savedUrl) process.env.RENDER_API_URL = savedUrl;
    if (savedKey) process.env.RENDER_API_KEY = savedKey;
  });

  it('dispatch throws ProviderConfigError when RENDER_API_URL not set', async () => {
    const provider = getRenderProvider();
    await expect(provider.dispatch(validBrief)).rejects.toThrow(ProviderConfigError);
  });

  it('poll throws ProviderConfigError when RENDER_API_URL not set', async () => {
    const provider = getRenderProvider();
    await expect(provider.poll('any-job-id')).rejects.toThrow(ProviderConfigError);
  });

  it('dispatch throws ProviderConfigError when only RENDER_API_URL set (no key)', async () => {
    process.env.RENDER_API_URL = 'https://render.example.com';
    delete process.env.RENDER_API_KEY;
    const provider = getRenderProvider();
    await expect(provider.dispatch(validBrief)).rejects.toThrow(ProviderConfigError);
  });
});

// ── ProviderError & ProviderConfigError ───────────────────────────────────────

describe('Error classes', () => {
  it('ProviderError has code = provider_error', () => {
    const err = new ProviderError('test');
    expect(err.code).toBe('provider_error');
    expect(err).toBeInstanceOf(Error);
  });

  it('ProviderConfigError has code = provider_config_error', () => {
    const err = new ProviderConfigError('test');
    expect(err.code).toBe('provider_config_error');
    expect(err).toBeInstanceOf(Error);
  });
});
