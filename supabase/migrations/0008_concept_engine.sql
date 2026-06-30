-- 0008_concept_engine.sql
-- Adds project_validations table and extends design_concepts with audit columns.

-- project_validations: one row per project, upserted on each validate call
create table if not exists project_validations (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references projects (id) on delete cascade,
  ok            boolean not null,
  issues        jsonb not null default '[]',
  validated_at  timestamptz not null default now(),
  unique (project_id)
);

alter table project_validations enable row level security;

create policy "project_validations: owner" on project_validations
  for all using (is_project_owner(project_id))
  with check (is_project_owner(project_id));

-- Extend design_concepts with raw audit + token columns (idempotent)
alter table design_concepts
  add column if not exists raw_json     text,
  add column if not exists input_tokens  int,
  add column if not exists output_tokens int;
