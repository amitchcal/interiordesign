import type { RenderProvider, RenderBrief, DispatchResult, PollResult } from '@/types/render'

// ── GenerativeRenderProvider ──────────────────────────────────────────────────
// Sends briefs to any HTTP render API that accepts a POST and supports
// job polling.  Swap RENDER_API_URL + RENDER_API_KEY to change vendors.

class GenerativeRenderProvider implements RenderProvider {
  readonly name = 'generative'

  private get baseUrl(): string {
    const url = process.env.RENDER_API_URL
    if (!url) throw new ProviderConfigError('RENDER_API_URL is not set')
    return url.replace(/\/$/, '')
  }

  private get apiKey(): string {
    const key = process.env.RENDER_API_KEY
    if (!key) throw new ProviderConfigError('RENDER_API_KEY is not set')
    return key
  }

  private headers() {
    return {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${this.apiKey}`,
    }
  }

  async dispatch(brief: RenderBrief): Promise<DispatchResult> {
    const res = await fetch(`${this.baseUrl}/render`, {
      method:  'POST',
      headers: this.headers(),
      body:    JSON.stringify(brief),
      signal:  AbortSignal.timeout(30_000),
    })

    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new ProviderError(`dispatch HTTP ${res.status}: ${body.slice(0, 200)}`)
    }

    const data = await res.json() as Record<string, unknown>

    // Accept either { job_id } or { id } from different provider conventions
    const externalJobId = String(data.job_id ?? data.id ?? '')
    if (!externalJobId) {
      throw new ProviderError('Provider did not return a job_id')
    }

    return { externalJobId }
  }

  async poll(externalJobId: string): Promise<PollResult> {
    const res = await fetch(`${this.baseUrl}/jobs/${externalJobId}`, {
      method:  'GET',
      headers: this.headers(),
      signal:  AbortSignal.timeout(15_000),
    })

    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new ProviderError(`poll HTTP ${res.status}: ${body.slice(0, 200)}`)
    }

    const data = await res.json() as Record<string, unknown>

    // Normalise provider-specific status strings
    const rawStatus = String(data.status ?? '').toLowerCase()
    const status = mapStatus(rawStatus)
    const output_url = status === 'done'
      ? String(data.output_url ?? data.image_url ?? data.url ?? '')
      : undefined

    return { status, output_url: output_url || undefined }
  }
}

// ── StubRenderProvider (used when RENDER_PROVIDER=stub or in tests) ───────────
// Simulates a slow render that completes after ~10 s of polling.

class StubRenderProvider implements RenderProvider {
  readonly name = 'stub'

  async dispatch(_brief: RenderBrief): Promise<DispatchResult> {  // eslint-disable-line @typescript-eslint/no-unused-vars
    // Return a deterministic fake job id so tests can verify round-trips
    const externalJobId = `stub-${Date.now()}`
    return { externalJobId }
  }

  async poll(externalJobId: string): Promise<PollResult> {
    // Parse timestamp from the id; simulate ~10 s processing time
    const ts = parseInt(externalJobId.replace('stub-', ''), 10)
    const elapsed = Date.now() - ts

    if (elapsed < 10_000) return { status: 'processing' }

    return {
      status:     'done',
      output_url: `https://placehold.co/1920x1080/4F46E5/FFFFFF?text=Render+Ready`,
    }
  }
}

// ── Factory: select provider from RENDER_PROVIDER env ─────────────────────────

export function getRenderProvider(): RenderProvider {
  const name = (process.env.RENDER_PROVIDER ?? 'generative').toLowerCase()
  switch (name) {
    case 'stub':        return new StubRenderProvider()
    case 'generative':  return new GenerativeRenderProvider()
    default:
      throw new ProviderConfigError(`Unknown RENDER_PROVIDER value: "${name}"`)
  }
}

// ── Error types ───────────────────────────────────────────────────────────────

export class ProviderError extends Error {
  readonly code = 'provider_error' as const
}

export class ProviderConfigError extends Error {
  readonly code = 'provider_config_error' as const
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function mapStatus(raw: string): import('@/types/render').RenderStatus {
  if (['done', 'completed', 'succeeded', 'success'].includes(raw)) return 'done'
  if (['failed', 'error', 'cancelled', 'canceled'].includes(raw))  return 'failed'
  if (['processing', 'in_progress', 'running'].includes(raw))      return 'processing'
  return 'processing'  // treat unknown as still processing
}
