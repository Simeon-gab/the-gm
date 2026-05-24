-- =====================================================================
-- Migration 0001 — Initial schema
-- Creates all tables, indexes, RLS, and storage buckets for The GM.
--
-- Run this in Supabase Studio → SQL Editor → New Query → Run.
-- Idempotent: safe to re-run, but you shouldn't need to.
-- =====================================================================

-- --- Extensions -------------------------------------------------------
create extension if not exists vector;
create extension if not exists pg_trgm;  -- for fuzzy text search

-- --- stores -----------------------------------------------------------
create table if not exists stores (
  id                    uuid primary key default gen_random_uuid(),
  owner_name            text not null,
  owner_phone           text not null unique,
  owner_email           text,
  store_name            text not null,
  store_type            text,
  timezone              text not null default 'Africa/Lagos',
  briefing_time         time not null default '06:30:00',
  language_preference   text not null default 'en-NG',
  tone_preference       text not null default 'professional_warm',
  voice_id              text,
  currency              text not null default 'NGN',
  escalation_threshold  numeric not null default 50000,
  is_active             boolean not null default true,
  created_at            timestamptz not null default now()
);
comment on table stores is 'One row per customer business we serve.';

-- --- suppliers --------------------------------------------------------
create table if not exists suppliers (
  id                 uuid primary key default gen_random_uuid(),
  store_id           uuid not null references stores(id) on delete cascade,
  name               text not null,
  phone              text,
  whatsapp           text,
  email              text,
  products_supplied  text[],
  payment_terms      text,
  lead_time_days     integer not null default 3,
  reliability_score  numeric not null default 0.8,
  last_order_at      timestamptz,
  notes              text,
  created_at         timestamptz not null default now()
);
create index if not exists idx_suppliers_store on suppliers(store_id);

-- --- products ---------------------------------------------------------
create table if not exists products (
  id                uuid primary key default gen_random_uuid(),
  store_id          uuid not null references stores(id) on delete cascade,
  external_id       text,
  name              text not null,
  category          text,
  cost_price        numeric,
  sell_price        numeric,
  current_stock     integer not null default 0,
  reorder_point     integer,
  reorder_quantity  integer,
  supplier_id       uuid references suppliers(id) on delete set null,
  unit              text not null default 'pcs',
  is_active         boolean not null default true,
  last_sold_at      timestamptz,
  updated_at        timestamptz not null default now(),
  unique (store_id, external_id)
);
create index if not exists idx_products_store on products(store_id);
create index if not exists idx_products_low_stock
  on products(store_id, current_stock)
  where current_stock <= 10;
create index if not exists idx_products_name_trgm
  on products using gin (name gin_trgm_ops);

-- --- customers --------------------------------------------------------
create table if not exists customers (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid not null references stores(id) on delete cascade,
  phone        text,
  name         text,
  tier         text not null default 'new',
  first_seen   timestamptz not null default now(),
  last_seen    timestamptz,
  total_spent  numeric not null default 0,
  visit_count  integer not null default 0,
  preferences  jsonb not null default '{}',
  notes        text,
  embedding    vector(1536),
  unique (store_id, phone)
);
create index if not exists idx_customers_store_tier on customers(store_id, tier);
create index if not exists idx_customers_embedding
  on customers using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- --- transactions -----------------------------------------------------
create table if not exists transactions (
  id              uuid primary key default gen_random_uuid(),
  store_id        uuid not null references stores(id) on delete cascade,
  external_id     text,
  total_amount    numeric not null,
  items           jsonb not null,
  payment_method  text,
  cashier_name    text,
  customer_id     uuid references customers(id) on delete set null,
  occurred_at     timestamptz not null,
  created_at      timestamptz not null default now(),
  unique (store_id, external_id)
);
create index if not exists idx_transactions_store_time
  on transactions(store_id, occurred_at desc);

-- --- purchase_orders --------------------------------------------------
create table if not exists purchase_orders (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null references stores(id) on delete cascade,
  supplier_id   uuid references suppliers(id) on delete set null,
  status        text not null default 'draft',
  items         jsonb not null,
  total_amount  numeric,
  notes         text,
  drafted_at    timestamptz not null default now(),
  approved_at   timestamptz,
  sent_at       timestamptz,
  received_at   timestamptz
);
create index if not exists idx_po_store_status on purchase_orders(store_id, status);

-- --- events -----------------------------------------------------------
create table if not exists events (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid not null references stores(id) on delete cascade,
  event_type   text not null,
  severity     text not null default 'routine',
  title        text not null,
  payload      jsonb not null default '{}',
  embedding    vector(1536),
  occurred_at  timestamptz not null default now(),
  briefed_at   timestamptz,
  resolved_at  timestamptz
);
create index if not exists idx_events_store_severity
  on events(store_id, severity, occurred_at desc);
create index if not exists idx_events_unbriefed
  on events(store_id, briefed_at)
  where briefed_at is null;
create index if not exists idx_events_embedding
  on events using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- --- conversations ----------------------------------------------------
create table if not exists conversations (
  id          uuid primary key default gen_random_uuid(),
  store_id    uuid not null references stores(id) on delete cascade,
  role        text not null check (role in ('owner', 'gm')),
  content     text not null,
  audio_url   text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_conversations_store_time
  on conversations(store_id, created_at desc);

-- --- briefings --------------------------------------------------------
create table if not exists briefings (
  id               uuid primary key default gen_random_uuid(),
  store_id         uuid not null references stores(id) on delete cascade,
  briefing_type    text not null check (briefing_type in ('morning', 'weekly', 'monthly', 'alert')),
  transcript       text not null,
  audio_url        text,
  delivered_at     timestamptz,
  acknowledged_at  timestamptz,
  created_at       timestamptz not null default now()
);
create index if not exists idx_briefings_store_type
  on briefings(store_id, briefing_type, created_at desc);

-- --- market_intel -----------------------------------------------------
create table if not exists market_intel (
  id               uuid primary key default gen_random_uuid(),
  store_id         uuid references stores(id) on delete cascade,
  intel_type       text not null,
  source           text,
  title            text,
  content          text,
  relevance_score  numeric,
  embedding        vector(1536),
  observed_at      timestamptz not null default now()
);
create index if not exists idx_market_intel_recent
  on market_intel(store_id, observed_at desc);
create index if not exists idx_market_intel_embedding
  on market_intel using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- =====================================================================
-- Row Level Security
-- For MVP, we use service-role-only access from server code.
-- All tables get RLS enabled; no policies = no client access.
-- We'll add per-user policies in a later migration when we add owner
-- accounts.
-- =====================================================================

alter table stores            enable row level security;
alter table suppliers         enable row level security;
alter table products          enable row level security;
alter table customers         enable row level security;
alter table transactions      enable row level security;
alter table purchase_orders   enable row level security;
alter table events            enable row level security;
alter table conversations     enable row level security;
alter table briefings         enable row level security;
alter table market_intel      enable row level security;

-- =====================================================================
-- Storage buckets
-- =====================================================================
insert into storage.buckets (id, name, public)
values
  ('briefings',  'briefings',  false),
  ('voice-notes','voice-notes',false),
  ('receipts',   'receipts',   false)
on conflict (id) do nothing;
