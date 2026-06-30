-- 0009_boq_tables.sql — BOQ line items and category summaries
-- All money stored as INTEGER in paise (minor units). No floats.

create table if not exists boq_items (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references projects(id) on delete cascade,
  item_code       text not null,
  label           text not null,
  category        text not null,
  sub_category    text,
  quantity        integer not null check (quantity > 0),
  unit            text not null,
  rate_minor      integer not null check (rate_minor >= 0),
  amount_minor    integer not null check (amount_minor >= 0),
  tax_rate_bps    integer not null default 1800,
  tax_minor       integer not null check (tax_minor >= 0),
  total_minor     integer not null check (total_minor >= 0),
  notes           text,
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now()
);

alter table boq_items enable row level security;

create policy "boq_items: owner" on boq_items
  for all using (is_project_owner(project_id))
  with check (is_project_owner(project_id));

create table if not exists boq_summaries (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references projects(id) on delete cascade,
  category        text not null,
  subtotal_minor  integer not null check (subtotal_minor >= 0),
  tax_minor       integer not null check (tax_minor >= 0),
  total_minor     integer not null check (total_minor >= 0),
  item_count      integer not null default 0,
  created_at      timestamptz not null default now(),
  unique (project_id, category)
);

alter table boq_summaries enable row level security;

create policy "boq_summaries: owner" on boq_summaries
  for all using (is_project_owner(project_id))
  with check (is_project_owner(project_id));

-- Overall BOQ roll-up stored as JSONB on the project row
-- Schema: { subtotal_minor, tax_minor, total_minor, budget_minor, budget_delta_minor,
--           value_engineering: [...], generated_at }
alter table projects
  add column if not exists boq_meta jsonb;

create index if not exists boq_items_project_idx     on boq_items (project_id, category, sort_order);
create index if not exists boq_summaries_project_idx  on boq_summaries (project_id);
