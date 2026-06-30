-- 0005_projects.sql — projects + rooms tables with RLS
-- market_profiles and rate_libraries were created in 0001_interior_init.sql

create table if not exists projects (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid references profiles(id) on delete cascade not null,
  name              text not null,
  market_profile_id text not null,
  status            text not null default 'draft'
    check (status in ('draft', 'active', 'completed', 'archived')),
  intake            jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists rooms (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid references projects(id) on delete cascade not null,
  name        text not null,
  area        numeric,
  area_unit   text,
  notes       text,
  created_at  timestamptz not null default now()
);

create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger projects_updated_at
  before update on projects
  for each row execute function set_updated_at();

alter table projects enable row level security;
alter table rooms    enable row level security;

create policy "users can manage own projects"
  on projects for all
  using  (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "users can manage rooms of own projects"
  on rooms for all
  using (
    project_id in (select id from projects where user_id = auth.uid())
  );
