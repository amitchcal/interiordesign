-- 0013_dna_enhancements.sql — Add richer columns to designer_dna_profiles

alter table designer_dna_profiles
  add column if not exists dominant_styles    jsonb not null default '[]',
  add column if not exists material_palette   jsonb not null default '[]',
  add column if not exists colour_palette     jsonb not null default '[]',
  add column if not exists signature_elements jsonb not null default '[]',
  add column if not exists spatial_principles jsonb not null default '[]',
  add column if not exists typical_budget_tier text,
  add column if not exists raw_analysis       jsonb not null default '{}',
  add column if not exists asset_count        integer not null default 0,
  add column if not exists confidence_score   numeric(4,2) not null default 0,
  add column if not exists confidence_note    text,
  add column if not exists updated_at         timestamptz not null default now();

-- Add dna_id foreign key to projects if not present
alter table projects
  add column if not exists dna_id uuid references designer_dna_profiles(id);

create index if not exists projects_dna_id_idx on projects (dna_id);
create index if not exists dna_profiles_user_idx on designer_dna_profiles (user_id);
create index if not exists dna_assets_dna_id_idx on dna_training_assets (dna_id);
