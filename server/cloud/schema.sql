-- Progress of signed-in learners on the website (Supabase / Postgres).
-- One row per account. The browser talks to this table directly, so these
-- rules are the only thing keeping one learner out of another's progress.
create table public.learner_state (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  revision integer not null check (revision > 0),
  state jsonb not null check (jsonb_typeof(state) = 'object' and octet_length(state::text) < 3000000),
  updated_at timestamptz not null default now()
);

alter table public.learner_state enable row level security;
revoke all on public.learner_state from anon, authenticated;
grant select, insert, update, delete on public.learner_state to authenticated;

create policy "own progress only" on public.learner_state
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create function public.touch_learner_state() returns trigger
  language plpgsql set search_path = '' as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end $$;

create trigger touch_learner_state before update on public.learner_state
  for each row execute function public.touch_learner_state();
