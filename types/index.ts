// Client-side static market profile (from lib/market-profiles.ts)
export type MarketId = 'IN' | 'US' | 'UK' | 'AE' | 'SG';

export interface CulturalRule {
  key: string;
  label: string;
  description: string;
  defaultEnabled: boolean;
}

export interface MarketProfile {
  id: MarketId;
  label: string;
  currencySymbol: string;
  currencyCode: string;
  unitSystem: 'metric' | 'imperial';
  areaUnit: string;
  tiers: string[];
  culturalRules: CulturalRule[];
}

// Project domain types
export type ProjectStatus = 'draft' | 'active' | 'completed' | 'archived';

export interface Project {
  id: string;
  user_id: string;
  name: string;
  market_profile_id: MarketId;
  status: ProjectStatus;
  intake: IntakeData | null;
  created_at: string;
  updated_at: string;
}

export interface Room {
  id: string;
  project_id: string;
  name: string;
  area: number | null;
  area_unit: string | null;
  notes: string | null;
  created_at: string;
}

export interface IntakeData {
  client_name: string;
  project_name: string;
  property_type: string;
  total_area: number;
  area_unit: string;
  budget_tier: string;
  budget_min: number | null;
  budget_max: number | null;
  currency_code: string;
  design_style: string[];
  start_date: string | null;
  end_date: string | null;
  cultural_rules: Record<string, boolean>;
  special_requirements: string;
}

export interface CreateProjectRequest {
  name: string;
  market_profile_id: MarketId;
  intake: IntakeData;
  /** Optional organisation (agency hub) the project belongs to. */
  org_id?: string | null;
}

export interface ProjectsQuota {
  used: number;
  limit: number;
  plan: 'free' | 'pro';
}
