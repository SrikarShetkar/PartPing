-- =============================================================================
-- PartPing — Phase 2 schema: organizations, catalog, inventory, requests,
-- offers, reservations, imports and activity
-- Target: Supabase PostgreSQL (PostgreSQL 15+)
--
-- This migration SUPERSEDES 0001_foundation.sql. The Phase 1 tables were never
-- used by the application; they are dropped here so a fresh database contains
-- exactly the Phase 2 model.
--
-- Security model:
--   * The Express backend connects with the Supabase SERVICE ROLE key, which
--     bypasses Row Level Security. Service-role credentials never leave the
--     backend.
--   * RLS is ENABLED on every table with NO policies, so anonymous/authenticated
--     keys are denied all access. The frontend never talks to Supabase
--     directly.
--   * Organization selection in the frontend is a DEMONSTRATION mechanism, not
--     an authorization boundary. Real authentication is future scope.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Remove superseded Phase 1 objects (safe if 0001 was never applied)
-- ---------------------------------------------------------------------------
drop table if exists public.activity_events cascade;
drop table if exists public.import_jobs cascade;
drop table if exists public.reservations cascade;
drop table if exists public.supplier_offers cascade;
drop table if exists public.emergency_requests cascade;
drop table if exists public.inventory_items cascade;
drop table if exists public.supplier_profiles cascade;
drop table if exists public.factories cascade;

drop type if exists public.request_urgency cascade;
drop type if exists public.request_status cascade;
drop type if exists public.match_type cascade;
drop type if exists public.reservation_status cascade;
drop type if exists public.import_status cascade;
drop type if exists public.inventory_condition cascade;
drop type if exists public.normalization_status cascade;
drop function if exists public.set_updated_at() cascade;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enumerated types
-- ---------------------------------------------------------------------------
create type public.organization_type as enum ('factory', 'dealer', 'repair_shop');
create type public.verification_status as enum ('unverified', 'verified');
create type public.stock_status as enum ('in_stock', 'low_stock', 'out_of_stock', 'archived');
create type public.stock_condition as enum ('new', 'refurbished', 'used');
create type public.inventory_source as enum ('manual', 'csv', 'excel', 'paper');
create type public.part_category as enum ('bearing', 'sensor', 'belt', 'valve', 'other');
create type public.request_urgency as enum ('normal', 'high', 'critical');
create type public.request_status as enum ('open', 'matched', 'reserved', 'fulfilled', 'cancelled');
create type public.compatibility_status as enum ('exact', 'potential_alternative', 'incompatible', 'insufficient_information');
create type public.offer_status as enum ('pending', 'accepted', 'rejected', 'withdrawn');
create type public.reservation_status as enum ('pending_confirmation', 'active', 'confirmed', 'cancelled', 'expired');
create type public.import_status as enum ('queued', 'processing', 'completed', 'failed');

-- ---------------------------------------------------------------------------
-- organizations — factories, dealers and repair shops
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 160),
  organization_type public.organization_type not null,
  industrial_area text not null,
  address text not null,
  latitude double precision check (latitude is null or latitude between -90 and 90),
  longitude double precision check (longitude is null or longitude between -180 and 180),
  contact_name text,
  contact_phone text,
  contact_email text,
  verification_status public.verification_status not null default 'unverified',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.organizations is 'Factories, dealers and repair shops. Seeded names are fictional demonstration records, never verified real suppliers.';

create index organizations_type_idx on public.organizations (organization_type);
create index organizations_area_idx on public.organizations (industrial_area);
create index organizations_name_idx on public.organizations using gin (to_tsvector('simple', name));

-- ---------------------------------------------------------------------------
-- parts — normalized spare-part catalog
-- ---------------------------------------------------------------------------
create table public.parts (
  id uuid primary key default gen_random_uuid(),
  category public.part_category not null,
  manufacturer text not null check (char_length(btrim(manufacturer)) between 1 and 120),
  part_number text not null check (char_length(btrim(part_number)) between 1 and 120),
  normalized_part_number text not null check (char_length(btrim(normalized_part_number)) between 1 and 120),
  part_name text not null check (char_length(btrim(part_name)) between 2 and 200),
  description text,
  specifications jsonb not null default '{}'::jsonb,
  unit_of_measure text not null default 'pcs',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (manufacturer, part_number),
  unique (manufacturer, normalized_part_number),
  constraint parts_specifications_object check (jsonb_typeof(specifications) = 'object')
);

comment on table public.parts is 'Normalized catalog entries. Different variants (seal type, bore size) are separate rows and are never assumed interchangeable.';
comment on column public.parts.specifications is 'Category-specific keys, e.g. bearing: bore_mm, od_mm, width_mm, seal_type, clearance; sensor: sensing_range_mm, output_type, operating_voltage; belt: belt_section, length_inches; valve: orifice, operating_voltage, valve_function.';

create index parts_normalized_part_number_idx on public.parts (normalized_part_number);
create index parts_category_idx on public.parts (category);
create index parts_normalized_search_idx on public.parts using gin (to_tsvector('simple', normalized_part_number || ' ' || part_name || ' ' || manufacturer));

-- ---------------------------------------------------------------------------
-- inventory — stock held by an organization
-- quantity_available is physical on-hand stock; free stock is
-- quantity_available - quantity_reserved.
-- ---------------------------------------------------------------------------
create table public.inventory (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  part_id uuid not null references public.parts (id) on delete restrict,
  quantity_available integer not null default 0 check (quantity_available >= 0),
  quantity_reserved integer not null default 0 check (quantity_reserved >= 0),
  unit_price numeric(14, 2) not null default 0 check (unit_price >= 0),
  currency char(3) not null default 'INR',
  condition public.stock_condition not null default 'new',
  stock_status public.stock_status not null default 'in_stock',
  source_type public.inventory_source not null default 'manual',
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, part_id),
  constraint inventory_reserved_within_stock check (quantity_reserved <= quantity_available)
);

comment on table public.inventory is 'Stock snapshots. quantity_reserved only changes through the reservation database functions.';

create index inventory_organization_idx on public.inventory (organization_id);
create index inventory_part_idx on public.inventory (part_id);
create index inventory_stock_status_idx on public.inventory (stock_status);
create index inventory_org_status_idx on public.inventory (organization_id, stock_status);

-- ---------------------------------------------------------------------------
-- emergency_requests
-- ---------------------------------------------------------------------------
create table public.emergency_requests (
  id uuid primary key default gen_random_uuid(),
  requester_organization_id uuid not null references public.organizations (id) on delete restrict,
  raw_description text,
  requested_category public.part_category,
  requested_part_number text,
  required_specifications jsonb not null default '{}'::jsonb,
  quantity integer not null check (quantity > 0),
  urgency public.request_urgency not null default 'normal',
  production_loss_per_hour numeric(14, 2) not null default 0 check (production_loss_per_hour >= 0),
  required_by timestamptz,
  delivery_address text,
  latitude double precision check (latitude is null or latitude between -90 and 90),
  longitude double precision check (longitude is null or longitude between -180 and 180),
  status public.request_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint requests_specifications_object check (jsonb_typeof(required_specifications) = 'object')
);

comment on table public.emergency_requests is 'Manual structured downtime requests. AI extraction of raw_description arrives in Phase 3.';

create index requests_status_idx on public.emergency_requests (status);
create index requests_urgency_idx on public.emergency_requests (urgency);
create index requests_requester_created_idx on public.emergency_requests (requester_organization_id, created_at desc);
create index requests_created_idx on public.emergency_requests (created_at desc);

-- ---------------------------------------------------------------------------
-- supplier_offers
-- ---------------------------------------------------------------------------
create table public.supplier_offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.emergency_requests (id) on delete cascade,
  inventory_id uuid not null references public.inventory (id) on delete restrict,
  supplier_organization_id uuid not null references public.organizations (id) on delete restrict,
  offered_quantity integer not null check (offered_quantity > 0),
  unit_price numeric(14, 2) not null check (unit_price >= 0),
  estimated_delivery_minutes integer not null check (estimated_delivery_minutes >= 0),
  delivery_cost numeric(14, 2) not null default 0 check (delivery_cost >= 0),
  compatibility_status public.compatibility_status not null default 'insufficient_information',
  compatibility_explanation text,
  status public.offer_status not null default 'pending',
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id, inventory_id),
  constraint offers_request_supplier_inventory_distinct unique (request_id, inventory_id)
);

comment on table public.supplier_offers is 'Supplier responses against an emergency request. compatibility_status drives how the UI groups them; alternatives are never auto-substituted.';

create index offers_request_idx on public.supplier_offers (request_id, compatibility_status);
create index offers_status_idx on public.supplier_offers (status);
create index offers_supplier_idx on public.supplier_offers (supplier_organization_id);
create index offers_created_idx on public.supplier_offers (created_at desc);

-- ---------------------------------------------------------------------------
-- reservations
-- supplier_offer_id is UNIQUE, which prevents allocating the same offer twice.
-- ---------------------------------------------------------------------------
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.emergency_requests (id) on delete restrict,
  inventory_id uuid not null references public.inventory (id) on delete restrict,
  supplier_offer_id uuid references public.supplier_offers (id) on delete restrict,
  requester_organization_id uuid not null references public.organizations (id) on delete restrict,
  supplier_organization_id uuid not null references public.organizations (id) on delete restrict,
  reserved_quantity integer not null check (reserved_quantity > 0),
  unit_price numeric(14, 2) not null check (unit_price >= 0),
  status public.reservation_status not null default 'pending_confirmation',
  expires_at timestamptz not null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (supplier_offer_id),
  constraint reservations_confirmed_has_timestamp check (status <> 'confirmed' or confirmed_at is not null),
  constraint reservations_expiry_after_created check (expires_at > created_at)
);

comment on table public.reservations is 'Temporary stock holds created exclusively through the reserve_inventory function.';

create index reservations_status_expiry_idx on public.reservations (status, expires_at);
create index reservations_request_idx on public.reservations (request_id);
create index reservations_inventory_idx on public.reservations (inventory_id);
create index reservations_requester_idx on public.reservations (requester_organization_id, created_at desc);

-- ---------------------------------------------------------------------------
-- inventory_imports (ingestion itself arrives in Phase 3)
-- ---------------------------------------------------------------------------
create table public.inventory_imports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  filename text not null,
  source_type public.inventory_source not null default 'csv',
  total_rows integer not null default 0 check (total_rows >= 0),
  successful_rows integer not null default 0 check (successful_rows >= 0),
  rejected_rows integer not null default 0 check (rejected_rows >= 0),
  status public.import_status not null default 'queued',
  error_details jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint imports_counts_consistent check (successful_rows + rejected_rows <= total_rows),
  constraint imports_errors_array check (jsonb_typeof(error_details) = 'array')
);

create index imports_organization_idx on public.inventory_imports (organization_id, created_at desc);

-- ---------------------------------------------------------------------------
-- activity_logs (append-only)
-- ---------------------------------------------------------------------------
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  entity_type text not null check (char_length(btrim(entity_type)) between 2 and 60),
  entity_id uuid not null,
  action text not null check (char_length(btrim(action)) between 2 and 60),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index activity_organization_created_idx on public.activity_logs (organization_id, created_at desc);
create index activity_created_idx on public.activity_logs (created_at desc);
create index activity_entity_idx on public.activity_logs (entity_type, entity_id);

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

do $$
declare
  t text;
begin
  foreach t in array array[
    'organizations', 'parts', 'inventory', 'emergency_requests',
    'supplier_offers', 'reservations', 'inventory_imports'
  ]
  loop
    execute format(
      'drop trigger if exists %I on public.%I;', t || '_updated_at', t
    );
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at();',
      t || '_updated_at', t
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Transactional stock reservation
-- Locks the inventory row, verifies free stock, inserts the reservation and
-- increments quantity_reserved atomically. Raises a meaningful error with a
-- machine-readable prefix when stock is insufficient.
-- ---------------------------------------------------------------------------
create or replace function public.reserve_inventory(
  p_request_id uuid,
  p_inventory_id uuid,
  p_requester_organization_id uuid,
  p_supplier_organization_id uuid,
  p_quantity integer,
  p_unit_price numeric,
  p_supplier_offer_id uuid default null,
  p_expires_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reservation_id uuid;
  v_available integer;
  v_reserved integer;
begin
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'RESERVATION_QUANTITY_INVALID: quantity must be a positive integer';
  end if;
  if p_unit_price is null or p_unit_price < 0 then
    raise exception 'RESERVATION_PRICE_INVALID: unit price cannot be negative';
  end if;

  select i.quantity_available, i.quantity_reserved
    into v_available, v_reserved
    from public.inventory i
   where i.id = p_inventory_id
     for update;

  if not found then
    raise exception 'INVENTORY_NOT_FOUND: no inventory record %', p_inventory_id;
  end if;

  if v_available - v_reserved < p_quantity then
    raise exception 'INSUFFICIENT_STOCK: requested %, only % free (of % on hand)',
      p_quantity, v_available - v_reserved, v_available;
  end if;

  insert into public.reservations (
    request_id, inventory_id, supplier_offer_id,
    requester_organization_id, supplier_organization_id,
    reserved_quantity, unit_price, status,
    expires_at
  )
  values (
    p_request_id, p_inventory_id, p_supplier_offer_id,
    p_requester_organization_id, p_supplier_organization_id,
    p_quantity, p_unit_price, 'active',
    coalesce(p_expires_at, now() + interval '4 hours')
  )
  returning id into v_reservation_id;

  update public.inventory
     set quantity_reserved = quantity_reserved + p_quantity
   where id = p_inventory_id;

  insert into public.activity_logs (organization_id, entity_type, entity_id, action, metadata)
  values (
    p_requester_organization_id, 'reservation', v_reservation_id, 'reservation.created',
    jsonb_build_object('quantity', p_quantity, 'inventory_id', p_inventory_id, 'request_id', p_request_id)
  );

  return v_reservation_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cancel a reservation and release its stock in one transaction
-- ---------------------------------------------------------------------------
create or replace function public.cancel_reservation(p_reservation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.reservations;
begin
  select * into v_row
    from public.reservations r
   where r.id = p_reservation_id
     and r.status in ('pending_confirmation', 'active')
     for update;

  if not found then
    raise exception 'RESERVATION_NOT_CANCELLABLE: reservation % is not active or pending', p_reservation_id;
  end if;

  update public.reservations
     set status = 'cancelled', updated_at = now()
   where id = p_reservation_id;

  update public.inventory
     set quantity_reserved = quantity_reserved - v_row.reserved_quantity,
         updated_at = now()
   where id = v_row.inventory_id;

  insert into public.activity_logs (organization_id, entity_type, entity_id, action, metadata)
  values (
    v_row.requester_organization_id, 'reservation', p_reservation_id, 'reservation.cancelled',
    jsonb_build_object('quantity', v_row.reserved_quantity, 'inventory_id', v_row.inventory_id)
  );

  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Confirm a reservation (does not touch stock; the hold already exists)
-- ---------------------------------------------------------------------------
create or replace function public.confirm_reservation(p_reservation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated boolean;
begin
  update public.reservations
     set status = 'confirmed', confirmed_at = now(), updated_at = now()
   where id = p_reservation_id
     and status in ('pending_confirmation', 'active');
  v_updated := found;

  if not v_updated then
    raise exception 'RESERVATION_NOT_CONFIRMABLE: reservation % is not active or pending', p_reservation_id;
  end if;

  insert into public.activity_logs (organization_id, entity_type, entity_id, action, metadata)
  select requester_organization_id, 'reservation', p_reservation_id, 'reservation.confirmed', '{}'::jsonb
    from public.reservations where id = p_reservation_id;

  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Expire every stale hold and release its stock. Safe to run repeatedly.
-- ---------------------------------------------------------------------------
create or replace function public.expire_reservations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_count integer := 0;
begin
  for r in
    select id, inventory_id, requester_organization_id, reserved_quantity
      from public.reservations
     where status in ('pending_confirmation', 'active')
       and expires_at < now()
     order by id
       for update
  loop
    update public.reservations
       set status = 'expired', updated_at = now()
     where id = r.id;

    -- The inventory check constraint (quantity_reserved >= 0) guarantees the
    -- released stock can never drive the counter below zero.
    update public.inventory
       set quantity_reserved = quantity_reserved - r.reserved_quantity,
           updated_at = now()
     where id = r.inventory_id;

    insert into public.activity_logs (organization_id, entity_type, entity_id, action, metadata)
    values (
      r.requester_organization_id, 'reservation', r.id, 'reservation.expired',
      jsonb_build_object('quantity', r.reserved_quantity, 'inventory_id', r.inventory_id)
    );

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Dashboard summary (single round trip for GET /api/dashboard/summary)
-- ---------------------------------------------------------------------------
create or replace function public.dashboard_summary(p_organization_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  select jsonb_build_object(
    'openRequests', (
      select count(*) from public.emergency_requests
       where status in ('open', 'matched')
         and (p_organization_id is null or requester_organization_id = p_organization_id)
    ),
    'criticalOpenRequests', (
      select count(*) from public.emergency_requests
       where status in ('open', 'matched')
         and urgency = 'critical'
         and (p_organization_id is null or requester_organization_id = p_organization_id)
    ),
    'inventoryRecords', (
      select count(*) from public.inventory
       where stock_status <> 'archived'
         and (p_organization_id is null or organization_id = p_organization_id)
    ),
    'inStockRecords', (
      select count(*) from public.inventory
       where stock_status in ('in_stock', 'low_stock')
         and (p_organization_id is null or organization_id = p_organization_id)
    ),
    'unitsAvailable', (
      select coalesce(sum(quantity_available - quantity_reserved), 0) from public.inventory
       where stock_status <> 'archived'
         and (p_organization_id is null or organization_id = p_organization_id)
    ),
    'activeReservations', (
      select count(*) from public.reservations
       where status in ('pending_confirmation', 'active')
         and (p_organization_id is null or requester_organization_id = p_organization_id)
    ),
    'pendingOffers', (
      select count(*) from public.supplier_offers o
        join public.emergency_requests r on r.id = o.request_id
       where o.status = 'pending'
         and r.status in ('open', 'matched')
         and (p_organization_id is null or r.requester_organization_id = p_organization_id)
    ),
    'requestsPerDay', (
      select coalesce(jsonb_agg(day_data order by day_data.day), '[]'::jsonb)
        from (
          select to_char(created_at::date, 'YYYY-MM-DD') as day, count(*)::integer as count
            from public.emergency_requests
           where created_at > now() - interval '14 days'
             and (p_organization_id is null or requester_organization_id = p_organization_id)
           group by created_at::date
        ) day_data
    )
  ) into result;

  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security: enabled with no policies.
--   * service_role (backend) bypasses RLS.
--   * anon / authenticated keys are denied every operation.
-- ---------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.parts enable row level security;
alter table public.inventory enable row level security;
alter table public.emergency_requests enable row level security;
alter table public.supplier_offers enable row level security;
alter table public.reservations enable row level security;
alter table public.inventory_imports enable row level security;
alter table public.activity_logs enable row level security;

commit;
