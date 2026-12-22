-- Unstuck schema. Works on any Postgres 14+ (local, Supabase, Neon).

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);

-- Passwordless login: one-time links, then a session cookie. Only hashes are stored.
create table login_tokens (
  token_hash text primary key,
  email text not null,
  next_path text not null default '/',
  expires_at timestamptz not null,
  used_at timestamptz
);

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);
create index sessions_user_idx on sessions (user_id);

create table helper_profiles (
  user_id uuid primary key references users on delete cascade,
  display_name text not null,
  skills text[] not null default '{}',
  bio text not null default '',
  rating_sum int not null default 0,
  rating_count int not null default 0,
  solves int not null default 0,
  last_seen timestamptz,          -- presence heartbeat: online if within ~45s
  last_claim_at timestamptz
);
create index helper_profiles_last_seen_idx on helper_profiles (last_seen desc);

create table requests (
  id text primary key,
  builder_id uuid references users on delete set null,
  builder_name text not null,
  builder_token_hash text not null,     -- lets anonymous / MCP builders manage their request
  title text not null,
  tool text not null,
  details text not null default '',
  error_log text not null default '',
  status text not null check (status in ('ai', 'waiting', 'live', 'solved', 'hidden')),
  triage jsonb,                         -- decision-model output (category, difficulty, probabilities, source)
  priority_helper_ids uuid[] not null default '{}',
  priority_until timestamptz,           -- best-matched helpers get first claim until this time
  created_at timestamptz not null default now(),
  escalated_at timestamptz,
  claimed_at timestamptz,
  solved_at timestamptz,
  solved_by text check (solved_by in ('ai', 'helper')),
  helper_id uuid references users on delete set null,
  helper_name text,
  resolution text,
  is_public boolean not null default false,
  rating int check (rating between 1 and 5),
  search tsvector generated always as (
    to_tsvector('english', title || ' ' || tool || ' ' || details || ' ' || error_log || ' ' || coalesce(resolution, ''))
  ) stored
);
create index requests_status_idx on requests (status, created_at desc);
create index requests_public_idx on requests (solved_at desc) where is_public;
create index requests_search_idx on requests using gin (search);
create index requests_builder_idx on requests (builder_id);
create index requests_helper_idx on requests (helper_id);

create table messages (
  id bigserial primary key,
  request_id text not null references requests on delete cascade,
  author text not null check (author in ('builder', 'helper', 'ai', 'system')),
  name text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index messages_request_idx on messages (request_id, id);

-- Fixed-window rate limits, updated atomically with one upsert.
create table rate_limits (
  key text primary key,
  count int not null,
  window_start timestamptz not null
);
