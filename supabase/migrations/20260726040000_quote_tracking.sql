-- Quote outcome tracking, follow-up phone, and reminder date.

alter table public.saved_quotes
  add column if not exists outcome text not null default 'pending',
  add column if not exists phone text,
  add column if not exists follow_up_at date;

alter table public.saved_quotes
  drop constraint if exists saved_quotes_outcome_check;

alter table public.saved_quotes
  add constraint saved_quotes_outcome_check check (
    outcome in (
      'pending',
      'thinking',
      'appointment_set',
      'fulfilled',
      'never_came_back',
      'lost'
    )
  );

-- Quotes that need a callback, sorted by due date.
create index if not exists saved_quotes_rep_follow_up_idx
  on public.saved_quotes (rep, follow_up_at)
  where follow_up_at is not null
    and outcome not in ('fulfilled', 'lost', 'never_came_back');
