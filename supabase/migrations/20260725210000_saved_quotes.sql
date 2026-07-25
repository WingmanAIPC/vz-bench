-- VZ Bench — saved quotes
-- Run this in the Supabase SQL editor, or with `supabase db push`.

create table if not exists public.saved_quotes (
  id uuid primary key default gen_random_uuid(),

  -- Rep id from REP_PINS, e.g. 'jake'. Not a foreign key: reps live in an env
  -- var, not a table, and inventing a users table to satisfy a constraint would
  -- be a second source of truth for who works here.
  rep text not null,

  created_at timestamptz not null default now(),

  -- The date the eligibility engine was evaluated against.
  as_of date not null,

  -- Wizard inputs. Enough to reopen the quote and replay it.
  state jsonb not null,

  -- The headline numbers exactly as they were quoted. This is deliberately
  -- redundant with `state`: promos change every week, so replaying a
  -- three-week-old quote against today's offers gives a different answer. The
  -- customer is holding the old one, and this is the column that remembers it.
  snapshot jsonb not null,

  -- Optional, rep-typed. There is no customer record; this is just a label to
  -- find the quote again.
  customer_label text,

  constraint saved_quotes_rep_not_blank check (length(trim(rep)) > 0)
);

-- The only read pattern: this rep's quotes, newest first.
create index if not exists saved_quotes_rep_created_idx
  on public.saved_quotes (rep, created_at desc);

-- Row level security is on with NO policies, which denies every request that
-- arrives as `anon` or `authenticated`. That is intentional and is the whole
-- security model: this app has no Supabase Auth, so RLS has no identity to key
-- a policy on. Access is server-side only, using the secret key, which bypasses
-- RLS. Do not add a permissive policy here — the publishable key is public, so
-- an `anon` policy on this table publishes every customer's name and bill.
alter table public.saved_quotes enable row level security;
