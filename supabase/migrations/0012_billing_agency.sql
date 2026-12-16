-- 0012_billing_agency.sql — billing + agency hub (Task 12)
--
-- Builds on the schema of record (0001): organizations, org_members (org_role enum:
-- owner | designer | viewer), projects.org_id and subscriptions already exist there.
-- This migration is additive only.
--
-- Note: an earlier draft of this file created a second "organisations" table and
-- policies on a projects.user_id column; it was never applied anywhere and is replaced.

-- ---------------------------------------------------------------------------
-- Organisations: plan is mirrored from the owner's active subscription by the webhook
-- ---------------------------------------------------------------------------
alter table organizations alter column plan set default 'free';
alter table organizations drop constraint if exists organizations_plan_check;
alter table organizations
  add constraint organizations_plan_check check (plan in ('free', 'starter', 'pro', 'agency'));

alter table org_members
  add column if not exists invited_at timestamptz not null default now();

-- ---------------------------------------------------------------------------
-- Subscriptions: gateway reference, billing period, market
-- ---------------------------------------------------------------------------
alter table subscriptions
  add column if not exists payment_gateway     text,
  add column if not exists payment_gateway_ref text,
  add column if not exists market_id           text,
  add column if not exists period_start        timestamptz,
  add column if not exists created_at          timestamptz not null default now(),
  add column if not exists updated_at          timestamptz not null default now();

alter table subscriptions drop constraint if exists subscriptions_status_check;
alter table subscriptions
  add constraint subscriptions_status_check
  check (status in ('active', 'past_due', 'canceled', 'replaced'));

-- Webhooks upsert on the gateway reference (Stripe subscription id / Razorpay order id).
alter table subscriptions drop constraint if exists subscriptions_payment_gateway_ref_key;
alter table subscriptions
  add constraint subscriptions_payment_gateway_ref_key unique (payment_gateway_ref);

create index if not exists subscriptions_owner_status_idx on subscriptions (owner_id, status);

-- ---------------------------------------------------------------------------
-- Processed webhook events (idempotency). Service role only: RLS on, no policies.
-- ---------------------------------------------------------------------------
create table if not exists billing_events (
  event_id    text primary key,
  provider    text not null check (provider in ('stripe', 'razorpay')),
  action      text not null,
  received_at timestamptz not null default now()
);
alter table billing_events enable row level security;

-- ---------------------------------------------------------------------------
-- Member invites: resolve an email to an auth user id. Service role only.
-- ---------------------------------------------------------------------------
create or replace function get_user_id_by_email(p_email text)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1;
$$;

revoke all on function get_user_id_by_email(text) from public, anon, authenticated;
grant execute on function get_user_id_by_email(text) to service_role;
