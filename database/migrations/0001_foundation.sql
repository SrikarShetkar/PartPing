-- =============================================================================
-- PartPing — Phase 1 schema foundation
-- Target: Supabase PostgreSQL (PostgreSQL 15+)
--
-- This migration is authored for Phase 2 integration and is NOT applied by the
-- Phase 1 application. The Express API in Phase 1 has no database connection.
--
-- Conventions:
--   * UUID primary keys
--   * timestamptz for every timestamp
--   * numeric(14,2) for money (INR in the demo dataset)
--   * Row Level Security enabled; policies arrive with auth in Phase 2
-- =============================================================================

begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enumerated types
-- ---------------------------------------------------------------------------
create type public.request_urgency as enum ('critical', 'high', 'standard');
create type public.request_status as enum ('open', 'matching', 'reserved', 'fulfilled', 'closed');
create type public.match_type as enum ('exact', 'alternative', 'incompatible');
create type public.reservation_status as enum ('pending', 'active', 'confirmed', 'cancelled', 'expired');
create type public.import_status as enum ('queued', 'completed', 'needs_review', 'failed');
create type public.inventory_condition as enum ('new', 'refurbished', 'used');
create type public.normalization_status as enum ('normalized', 'needs_review', 'missing_fields');

-- ---------------------------------------------------------------------------
-- Organizations
-- ---------------------------------------------------------------------------
create table public.factories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  city text not null,
  region text not null,
  country text not null default 'India',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.factories is 'Plants that raise emergency requests. Phase 1 demo data uses three Indian plants.';

create table public.supplier_profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  region text,
  distance_km numeric(8,1),
  rating numeric(2,1) check (rating between 0 and 5),
  on_time_rate numeric(5,2) check (on_time_rate between 0 and 100),
  response_minutes integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.supplier_profiles is 'Supplier network directory. Distances are straight-line demo values until map integration.';

-- ---------------------------------------------------------------------------
-- Inventory
-- ---------------------------------------------------------------------------
create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  factory_id uuid not null references public.factories(id) on delete restrict,
  supplier_id uuid references public.supplier_profiles(id) on delete set null,
  sku text not null,
  part_number text not null,
  description text not null,
  brand text,
  category text,
  quantity integer not null default 0 check (quantity >= 0),
  unit text not null default 'pcs',
  condition public.inventory_condition not null default 'new',
  location text,
  normalization_status public.normalization_status not null default 'needs_review',
  missing_fields text[] not null default '{}',
  source text not null default 'import' check (source in ('import', 'manual')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (factory_id, sku)
);

comment on table public.inventory_items is 'Normalized spare-part stock. Quantity is a snapshot, not a reservation-aware balance.';

create index inventory_items_factory_part_idx on public.inventory_items (factory_id, part_number);
create index inventory_items_normalization_idx on public.inventory_items (normalization_status);

-- ---------------------------------------------------------------------------
-- Emergency requests
-- ---------------------------------------------------------------------------
create table public.emergency_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  factory_id uuid not null references public.factories(id) on delete restrict,
  created_by uuid,
  title text not null,
  raw_description text not null,
  part_number text,
  part_description text,
  brand text,
  category text,
  quantity integer not null check (quantity > 0),
  unit text not null default 'pcs',
  line_ref text,
  urgency public.request_urgency not null default 'standard',
  status public.request_status not null default 'open',
  loss_per_hour numeric(14,2) not null check (loss_per_hour >= 0),
  extraction_method text not null default 'manual' check (extraction_method in ('manual', 'rule_based', 'ai_assisted')),
  extracted_spec jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);

comment on table public.emergency_requests is 'Downtime incidents. raw_description preserves the operator text; extracted_spec stores normalized fields.';
comment on column public.emergency_requests.created_by is 'References auth.users in Phase 2. Null in the Phase 1 foundation.';

create index emergency_requests_status_idx on public.emergency_requests (status, urgency);
create index emergency_requests_factory_idx on public.emergency_requests (factory_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Supplier offers
-- ---------------------------------------------------------------------------
create table public.supplier_offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.emergency_requests(id) on delete cascade,
  supplier_id uuid not null references public.supplier_profiles(id) on delete restrict,
  part_number text not null,
  match_type public.match_type not null default 'exact',
  stock_quantity integer not null check (stock_quantity >= 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  delivery_hours numeric(6,1) not null check (delivery_hours >= 0),
  delivery_cost numeric(14,2) not null default 0 check (delivery_cost >= 0),
  note text,
  created_at timestamptz not null default now(),
  unique (request_id, supplier_id, part_number)
);

comment on column public.supplier_offers.match_type is 'Alternative variants are never auto-substituted; incompatible offers are excluded from ranking.';

create index supplier_offers_request_idx on public.supplier_offers (request_id, match_type);

-- ---------------------------------------------------------------------------
-- Reservations
-- ---------------------------------------------------------------------------
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  request_id uuid not null references public.emergency_requests(id) on delete restrict,
  offer_id uuid not null references public.supplier_offers(id) on delete restrict,
  supplier_id uuid not null references public.supplier_profiles(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price numeric(14,2) not null,
  delivery_cost numeric(14,2) not null default 0,
  total numeric(14,2) not null,
  status public.reservation_status not null default 'pending',
  expires_at timestamptz not null,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at > created_at)
);

comment on table public.reservations is 'Temporary stock holds. Phase 1 UI only; no rows are written by the application yet.';

create index reservations_status_expiry_idx on public.reservations (status, expires_at);
create index reservations_request_idx on public.reservations (request_id);

-- ---------------------------------------------------------------------------
-- Imports and activity
-- ---------------------------------------------------------------------------
create table public.import_jobs (
  id uuid primary key default gen_random_uuid(),
  factory_id uuid not null references public.factories(id) on delete restrict,
  file_name text not null,
  row_count integer not null default 0,
  matched_count integer not null default 0,
  review_count integer not null default 0,
  status public.import_status not null default 'queued',
  error_detail text,
  imported_at timestamptz not null default now()
);

comment on table public.import_jobs is 'CSV/Excel import runs. Parsing and normalization are Phase 3 deliverables.';

create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.emergency_requests(id) on delete set null,
  reservation_id uuid references public.reservations(id) on delete set null,
  actor text,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

comment on table public.activity_events is 'Append-only operational trail used for measured analytics in Phase 2.';

create index activity_events_request_idx on public.activity_events (request_id, created_at desc);
create index activity_events_created_idx on public.activity_events (created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists factories_updated_at on public.factories;
create trigger factories_updated_at before update on public.factories
  for each row execute function public.set_updated_at();

drop trigger if exists supplier_profiles_updated_at on public.supplier_profiles;
create trigger supplier_profiles_updated_at before update on public.supplier_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists inventory_items_updated_at on public.inventory_items;
create trigger inventory_items_updated_at before update on public.inventory_items
  for each row execute function public.set_updated_at();

drop trigger if exists emergency_requests_updated_at on public.emergency_requests;
create trigger emergency_requests_updated_at before update on public.emergency_requests
  for each row execute function public.set_updated_at();

drop trigger if exists reservations_updated_at on public.reservations;
create trigger reservations_updated_at before update on public.reservations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security (policies ship with authentication in Phase 2)
-- ---------------------------------------------------------------------------
alter table public.factories enable row level security;
alter table public.supplier_profiles enable row level security;
alter table public.inventory_items enable row level security;
alter table public.emergency_requests enable row level security;
alter table public.supplier_offers enable row level security;
alter table public.reservations enable row level security;
alter table public.import_jobs enable row level security;
alter table public.activity_events enable row level security;

commit;
