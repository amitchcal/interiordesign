-- 0010_proposals.sql — Client proposals table

create table if not exists proposals (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references projects(id) on delete cascade,
  version         int not null default 1,
  proposal        jsonb not null,
  raw_json        text not null,
  pdf_url         text,
  storage_path    text,
  boq_total       numeric not null,
  currency_code   text not null,
  currency_symbol text not null,
  input_tokens    int,
  output_tokens   int,
  created_at      timestamptz not null default now(),
  unique (project_id, version)
);

alter table proposals enable row level security;

create policy "proposals: owner" on proposals
  for all using (is_project_owner(project_id))
  with check (is_project_owner(project_id));

-- Storage bucket for proposal PDFs must be created via Supabase dashboard:
-- INSERT INTO storage.buckets (id, name, public) VALUES ('proposals', 'proposals', true)
-- ON CONFLICT DO NOTHING;
