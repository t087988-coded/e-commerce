-- Income tracking: money coming in (salary, property, bonuses, investment
-- withdrawals...). Each user sees and changes only their own rows.

create table public.incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 80),
  amount numeric(12, 3) not null check (amount > 0),
  source text not null check (source in ('salary', 'property', 'bonus', 'investments', 'other')),
  received_on date not null,
  created_at timestamptz not null default now()
);

create index incomes_user_received_idx on public.incomes (user_id, received_on desc);

alter table public.incomes enable row level security;

create policy "Users can view their own income"
  on public.incomes for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own income"
  on public.incomes for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own income"
  on public.incomes for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own income"
  on public.incomes for delete to authenticated
  using ((select auth.uid()) = user_id);
