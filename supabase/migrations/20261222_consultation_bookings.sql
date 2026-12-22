-- Paid money-coaching consultations, paid through Tap Payments.
--
-- Who can change what:
--   * customers can create a booking (service, time, notes) and read their own;
--   * the price is copied from consultation_services by a trigger, never sent by the app;
--   * payment_status and every other payment column can only be written by the
--     edge functions (service role). Customers have no UPDATE privilege at all,
--     and INSERT is granted on three columns only, so the database itself refuses
--     "set payment_status = 'paid'" from the app.

create table public.consultation_services (
  id text primary key,
  name text not null,
  description text not null,
  duration_minutes int not null check (duration_minutes between 15 and 180),
  price numeric(10, 3) not null check (price > 0),
  currency text not null default 'KWD',
  sort_order int not null default 0,
  active boolean not null default true
);

alter table public.consultation_services enable row level security;

create policy "Anyone signed in can see active services"
  on public.consultation_services for select to authenticated
  using (active);

revoke all on public.consultation_services from anon, authenticated;
grant select on public.consultation_services to authenticated;

insert into public.consultation_services (id, name, description, duration_minutes, price, sort_order) values
  ('checkup', 'Money check-up', 'We look at your spending together and find quick wins.', 30, 10.000, 1),
  ('debt', 'Debt payoff plan', 'A step-by-step plan to pay off loans and cards faster.', 45, 15.000, 2),
  ('plan', 'Full financial plan', 'Budget, savings goals and an emergency fund, built around your income.', 60, 25.000, 3);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  service_id text not null references public.consultation_services (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  notes text check (notes is null or char_length(notes) <= 500),
  amount numeric(10, 3) not null,
  currency text not null default 'KWD',
  -- unpaid: created, checkout not started / pending: at Tap's checkout
  -- paid: Tap confirmed CAPTURED / failed: declined, cancelled, timed out...
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'pending', 'paid', 'failed')),
  -- The time slot is held until this moment while unpaid/pending.
  hold_expires_at timestamptz not null default now() + interval '15 minutes',
  checkout_attempt int not null default 0,
  tap_charge_id text unique,
  tap_status text,
  checkout_url text,
  failure_reason text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index bookings_user_idx on public.bookings (user_id, starts_at desc);
create index bookings_slot_idx on public.bookings (starts_at, ends_at);

alter table public.bookings enable row level security;

create policy "Read own bookings, or all if admin"
  on public.bookings for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "Customers book for themselves"
  on public.bookings for insert to authenticated
  with check (user_id = (select auth.uid()));

-- A customer may delete a booking that never reached Tap or that failed.
-- Pending and paid bookings stay, so money can never be orphaned.
create policy "Delete own unpaid or failed bookings"
  on public.bookings for delete to authenticated
  using (user_id = (select auth.uid()) and payment_status in ('unpaid', 'failed'));

-- Column-level lock: no UPDATE at all, INSERT only on the three booking fields.
revoke all on public.bookings from anon, authenticated;
grant select, delete on public.bookings to authenticated;
grant insert (service_id, starts_at, notes) on public.bookings to authenticated;

-- True when [starts_at, ends_at) clashes with a paid booking or a live hold.
create or replace function public.slot_taken(p_starts timestamptz, p_ends timestamptz, p_ignore uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bookings b
    where b.starts_at < p_ends and b.ends_at > p_starts
      and (p_ignore is null or b.id <> p_ignore)
      and (b.payment_status = 'paid'
           or (b.payment_status in ('unpaid', 'pending') and b.hold_expires_at > now()))
  );
$$;

-- Fills in the price and end time, checks the slot, and makes sure nothing the
-- app sent can set payment fields (defence in depth on top of the column grants).
create or replace function public.prepare_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  svc public.consultation_services;
  local_start timestamp;
  local_end timestamp;
begin
  select * into svc from public.consultation_services where id = new.service_id and active;
  if not found then
    raise exception 'That consultation is not available.';
  end if;

  new.ends_at := new.starts_at + make_interval(mins => svc.duration_minutes);
  new.amount := svc.price;
  new.currency := svc.currency;
  new.payment_status := 'unpaid';
  new.hold_expires_at := now() + interval '15 minutes';
  new.checkout_attempt := 0;
  new.tap_charge_id := null;
  new.tap_status := null;
  new.checkout_url := null;
  new.failure_reason := null;
  new.paid_at := null;
  new.created_at := now();
  new.updated_at := now();

  -- Opening hours: 10:00 to 20:00 Kuwait time, on the hour or half hour.
  local_start := new.starts_at at time zone 'Asia/Kuwait';
  local_end := new.ends_at at time zone 'Asia/Kuwait';
  if new.starts_at < now() + interval '1 hour' then
    raise exception 'Pick a time at least an hour from now.';
  end if;
  if new.starts_at > now() + interval '30 days' then
    raise exception 'You can book up to 30 days ahead.';
  end if;
  if extract(minute from local_start) not in (0, 30) or extract(second from local_start) <> 0
     or local_start::time < time '10:00' or local_end::time > time '20:00'
     or local_end::date <> local_start::date then
    raise exception 'Consultations run from 10:00 to 20:00 Kuwait time.';
  end if;

  -- One booking at a time per slot; the lock stops two people grabbing it together.
  perform pg_advisory_xact_lock(hashtext('bookings-slots'));
  if public.slot_taken(new.starts_at, new.ends_at) then
    raise exception 'That time was just taken. Please pick another.';
  end if;
  return new;
end;
$$;

create trigger bookings_prepare
  before insert on public.bookings
  for each row execute function public.prepare_booking();

-- Busy time ranges (no names, no ids) so the app can grey out taken slots.
create or replace function public.busy_slots(p_from timestamptz, p_to timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select b.starts_at, b.ends_at from public.bookings b
  where b.starts_at < p_to and b.ends_at > p_from
    and (b.payment_status = 'paid'
         or (b.payment_status in ('unpaid', 'pending') and b.hold_expires_at > now()))
  order by b.starts_at;
$$;

-- Every webhook/refresh we receive, once per (charge, status). A duplicate
-- webhook hits the unique key and is ignored.
create table public.payment_events (
  id bigint generated always as identity primary key,
  booking_id uuid references public.bookings (id) on delete set null,
  tap_charge_id text not null,
  tap_status text not null,
  source text not null check (source in ('webhook', 'refresh')),
  payload jsonb not null,
  received_at timestamptz not null default now(),
  unique (tap_charge_id, tap_status)
);

alter table public.payment_events enable row level security;
revoke all on public.payment_events from anon, authenticated;
-- No policies: only the service role (edge functions) reads or writes these.

revoke all on function public.slot_taken(timestamptz, timestamptz, uuid) from public, anon, authenticated;
revoke all on function public.prepare_booking() from public, anon, authenticated;
revoke all on function public.busy_slots(timestamptz, timestamptz) from public, anon;
grant execute on function public.busy_slots(timestamptz, timestamptz) to authenticated;
