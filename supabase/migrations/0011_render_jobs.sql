-- 0011_render_jobs.sql — Render job tracking

create table if not exists render_jobs (
  id               uuid primary key default gen_random_uuid(),
  project_id       uuid not null references projects(id) on delete cascade,
  room             text not null,
  provider         text not null,
  brief            jsonb not null default '{}',
  external_job_id  text,
  status           text not null default 'queued'
                   check (status in ('queued','dispatched','processing','done','failed')),
  output_url       text,
  error            text,
  dispatched_at    timestamptz,
  completed_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

alter table render_jobs enable row level security;

create policy "render_jobs: owner" on render_jobs
  for all using (is_project_owner(project_id))
  with check (is_project_owner(project_id));

create index if not exists render_jobs_project_idx on render_jobs (project_id);
create index if not exists render_jobs_status_idx  on render_jobs (status);
