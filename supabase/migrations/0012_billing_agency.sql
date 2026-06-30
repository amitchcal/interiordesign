-- 0012_billing_agency.sql — organisations, org_members, enhanced subscriptions

-- organisations
create table if not exists organisations (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  owner_id   uuid references auth.users(id) not null,
  plan       text not null default 'free' check (plan in ('free', 'starter', 'pro', 'agency')),
  created_at timestamptz default now()
);

-- org_members
create table if not exists org_members (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid references organisations(id) on delete cascade not null,
  user_id     uuid references auth.users(id) on delete cascade not null,
  role        text not null default 'viewer' check (role in ('owner', 'editor', 'viewer')),
  invited_at  timestamptz default now(),
  accepted_at timestamptz,
  unique (org_id, user_id)
);

-- Add org_id to projects
alter table projects
  add column if not exists org_id uuid references organisations(id) on delete set null;

create index if not exists projects_org_id_idx on projects (org_id);

-- Extend subscriptions table with new columns (additive)
alter table subscriptions
  add column if not exists org_id           uuid references organisations(id) on delete cascade,
  add column if not exists payment_gateway  text,
  add column if not exists payment_gateway_ref text,
  add column if not exists market_id        text,
  add column if not exists updated_at       timestamptz default now();

-- RLS
alter table organisations enable row level security;
alter table org_members    enable row level security;

create policy "org members can read org"
  on organisations for select
  using (
    id in (select org_id from org_members where user_id = auth.uid())
    or owner_id = auth.uid()
  );

create policy "org owner can modify org"
  on organisations for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "users can read their own membership"
  on org_members for select
  using (user_id = auth.uid());

create policy "org owner can manage members"
  on org_members for all
  using (
    org_id in (select id from organisations where owner_id = auth.uid())
  );

-- Extended project RLS for org members
create policy "org members can view org projects"
  on projects for select
  using (
    user_id = auth.uid()
    or (
      org_id is not null
      and org_id in (select org_id from org_members where user_id = auth.uid())
    )
  );
