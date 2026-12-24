-- Photothree Sync (回忆之廊云同步) Neon PostgreSQL schema
-- Run this in the Neon SQL editor or with: psql "$DATABASE_URL" -f db/schema.sql

create extension if not exists pgcrypto;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  username_lower text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  refresh_token_hash text not null unique,
  device_id text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index if not exists sessions_user_id_idx on sessions(user_id);

create table if not exists libraries (
  user_id uuid primary key references users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  revision bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by_device text
);

create table if not exists library_history (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  revision bigint not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, revision)
);

create index if not exists library_history_user_revision_idx
  on library_history(user_id, revision desc);

create table if not exists user_devices (
  user_id uuid not null references users(id) on delete cascade,
  device_id text not null,
  device_name text,
  user_agent text,
  ip text,
  first_seen_at timestamptz not null default now(),
  last_login_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  login_count integer not null default 1,
  primary key (user_id, device_id)
);

create index if not exists user_devices_user_last_seen_idx
  on user_devices(user_id, last_seen_at desc);

create table if not exists auth_rate_limits (
  rate_key text primary key,
  failures integer not null default 0,
  first_failure_at timestamptz not null default now(),
  blocked_until timestamptz
);
