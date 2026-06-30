-- 0006_floorplan_parse.sql — add vision-parse result columns to floor_plans

alter table floor_plans
  add column if not exists parse_status text not null default 'pending'
    check (parse_status in ('pending', 'processing', 'done', 'failed')),
  add column if not exists parsed_rooms jsonb,
  add column if not exists parse_notes  text;

-- Unique floor plan per project (upsert target)
alter table floor_plans
  drop constraint if exists floor_plans_project_id_key;
alter table floor_plans
  add constraint floor_plans_project_id_key unique (project_id);

-- Unique room name per project (upsert target used during auto-populate)
alter table rooms
  drop constraint if exists rooms_project_id_name_key;
alter table rooms
  add constraint rooms_project_id_name_key unique (project_id, name);
