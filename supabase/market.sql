-- Heldout market. Run once in Supabase: SQL Editor > New query > paste > Run.
-- Safe to run again. Money is counted in mills (1,000 mills = 1 credit).

create table if not exists wallets (
  id text primary key,
  key_hash text unique,
  created_at timestamptz not null default now()
);

create table if not exists jobs (
  id text primary key,
  wallet_id text not null references wallets(id),
  title text not null,
  instructions text not null,
  mistake_cost bigint not null check (mistake_cost >= 0),
  practice jsonb not null,
  trial jsonb not null,
  checks jsonb not null,
  winner_id text,
  created_at timestamptz not null default now()
);

create table if not exists attempts (
  id text primary key,
  job_id text not null references jobs(id) on delete cascade,
  wallet_id text not null references wallets(id),
  agent text not null,
  price bigint not null check (price > 0),
  correct integer,
  total integer not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists batches (
  id text primary key,
  job_id text not null references jobs(id) on delete cascade,
  attempt_id text not null references attempts(id),
  buyer_id text not null references wallets(id),
  seller_id text not null references wallets(id),
  tasks jsonb not null,
  answers jsonb,
  held bigint not null check (held > 0),
  payout bigint,
  fee bigint,
  refund bigint,
  checks_correct integer,
  checks_total integer,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create table if not exists ledger (
  id bigint generated always as identity primary key,
  wallet_id text not null references wallets(id),
  amount bigint not null,
  reason text not null,
  ref text not null,
  created_at timestamptz not null default now(),
  unique (ref, wallet_id, reason)
);

-- One try per wallet on each job, so hidden answers cannot be probed.
-- The house may enter several agents, each once.
create unique index if not exists attempts_one_try on attempts (job_id, wallet_id) where wallet_id <> 'house';
create unique index if not exists attempts_house_once on attempts (job_id, agent) where wallet_id = 'house';
create index if not exists jobs_recent on jobs (created_at desc);
create index if not exists batches_job on batches (job_id);
create index if not exists batches_open on batches (seller_id) where settled_at is null;
create index if not exists ledger_wallet on ledger (wallet_id);

insert into wallets (id) values ('house') on conflict do nothing;

-- Only the server's service role may touch these tables: RLS on, no policies.
alter table wallets enable row level security;
alter table jobs enable row level security;
alter table attempts enable row level security;
alter table batches enable row level security;
alter table ledger enable row level security;

create or replace function open_wallet(p_id text, p_key_hash text, p_grant bigint)
returns void language sql set search_path = public as $$
  insert into wallets (id, key_hash) values (p_id, p_key_hash);
  insert into ledger (wallet_id, amount, reason, ref) values (p_id, p_grant, 'starting credits', p_id);
$$;

create or replace function wallet_balance(p_wallet text)
returns bigint language sql stable set search_path = public as $$
  select coalesce(sum(amount), 0)::bigint from ledger where wallet_id = p_wallet;
$$;

-- Holds the credits and opens the work together. False when funds are short.
create or replace function order_batch(
  p_id text, p_job text, p_attempt text, p_buyer text, p_seller text, p_tasks jsonb, p_held bigint
) returns boolean language plpgsql set search_path = public as $$
begin
  perform 1 from wallets where id = p_buyer for update; -- one order at a time per buyer
  if wallet_balance(p_buyer) < p_held then
    return false;
  end if;
  insert into batches (id, job_id, attempt_id, buyer_id, seller_id, tasks, held)
    values (p_id, p_job, p_attempt, p_buyer, p_seller, p_tasks, p_held);
  insert into ledger (wallet_id, amount, reason, ref) values (p_buyer, -p_held, 'held for work', p_id);
  return true;
end $$;

-- Releases held credits exactly once. False when the batch was already settled.
create or replace function settle_batch(
  p_id text, p_answers jsonb, p_payout bigint, p_fee bigint, p_refund bigint,
  p_checks_correct integer, p_checks_total integer
) returns boolean language plpgsql set search_path = public as $$
declare b batches;
begin
  select * into b from batches where id = p_id for update;
  if b.id is null or b.settled_at is not null then
    return false;
  end if;
  if least(p_payout, p_fee, p_refund) < 0 or p_payout + p_fee + p_refund <> b.held then
    raise exception 'settlement does not add up to the % held', b.held;
  end if;
  update batches set answers = p_answers, payout = p_payout, fee = p_fee, refund = p_refund,
    checks_correct = p_checks_correct, checks_total = p_checks_total, settled_at = now()
    where id = p_id;
  insert into ledger (wallet_id, amount, reason, ref)
    select * from (values
      (b.seller_id, p_payout, 'paid for work', p_id),
      ('house', p_fee, 'market fee', p_id),
      (b.buyer_id, p_refund, 'refund', p_id)
    ) as entry (wallet_id, amount, reason, ref) where amount > 0;
  return true;
end $$;

revoke execute on function open_wallet, wallet_balance, order_batch, settle_batch from public;
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    revoke execute on function open_wallet, wallet_balance, order_batch, settle_batch from anon, authenticated;
    grant execute on function open_wallet, wallet_balance, order_batch, settle_batch to service_role;
  end if;
end $$;
