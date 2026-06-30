export interface MissingField {
  field: string
  message: string
}

export interface CulturalConfirmation {
  id: string
  label: string
  default: boolean
  current: boolean | null   // null = not yet confirmed by user
  requires_confirmation: boolean
}

export interface ValidationResult {
  valid: boolean
  missing: MissingField[]
  cultural_confirmations: CulturalConfirmation[]
  summary: string
}

export interface ProjectIntake {
  project_name?: string
  space_type?: string
  total_area_sqft?: number
  budget_inr?: number
  location_city?: string
  style_preference?: string | string[]
  occupants?: string
  timeline_weeks?: number
  [key: string]: unknown
}

export type CulturalOverrides = Record<string, boolean>
