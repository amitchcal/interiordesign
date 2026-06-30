// ── Render brief ──────────────────────────────────────────────────────────────

export interface RenderBrief {
  room:              string        // 'living_room' | 'master_bedroom' | etc.
  room_label:        string        // human label shown in UI
  style_preference:  string | string[]
  space_type:        string
  total_area_sqft:   number
  location_city:     string
  cultural_overrides?: Record<string, boolean>
  boq_highlights?:  string[]      // top 3-5 material/finish choices from BOQ
  mood?:            string
  extra_instructions?: string
}

// ── Provider interface ────────────────────────────────────────────────────────

export type RenderStatus = 'queued' | 'dispatched' | 'processing' | 'done' | 'failed'

export interface DispatchResult {
  externalJobId: string
}

export interface PollResult {
  status:      RenderStatus
  output_url?: string
  error?:      string
}

/** Implement this interface to add a new render backend — no route code changes needed. */
export interface RenderProvider {
  readonly name: string
  dispatch(brief: RenderBrief): Promise<DispatchResult>
  poll(externalJobId: string): Promise<PollResult>
}

// ── DB row shape ──────────────────────────────────────────────────────────────

export interface RenderJobRow {
  id:              string
  project_id:      string
  room:            string
  provider:        string
  brief:           RenderBrief
  external_job_id: string | null
  status:          RenderStatus
  output_url:      string | null
  error:           string | null
  dispatched_at:   string | null
  completed_at:    string | null
  created_at:      string
  updated_at:      string
}
