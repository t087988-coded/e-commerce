-- Roles: every account is either an "admin" or a "customer".
-- New sign-ups are customers. Only admins can change roles, through
-- admin_set_role(); nobody can edit their own role directly.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'customer' check (role in ('admin', 'customer')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- True when the signed-in user is an admin. SECURITY DEFINER so policies
-- that call it don't recurse into profiles' own RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Users can read their own profile; admins can read all of them.
-- There are no insert/update/delete policies: roles change only via
-- the trigger below and admin_set_role().
create policy "Read own profile, or all if admin"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

-- Give every new account a "customer" profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Existing accounts: the project owner's account(s) that exist today
-- become admins; everyone who signs up from now on is a customer.
insert into public.profiles (id, role)
select id, 'admin' from auth.users
on conflict (id) do nothing;

-- Admin: list every account with a summary of its spending.
create or replace function public.admin_list_users()
returns table (
  id uuid,
  email text,
  role text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  expense_count bigint,
  total_spent numeric,
  media_bytes bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  return query
    select
      u.id,
      u.email::text,
      coalesce(p.role, 'customer'),
      u.created_at,
      u.last_sign_in_at,
      (select count(*) from public.expenses e where e.user_id = u.id),
      (select coalesce(sum(e.amount), 0) from public.expenses e where e.user_id = u.id),
      (select coalesce(sum(a.size_bytes), 0)::bigint from public.expense_attachments a where a.user_id = u.id)
    from auth.users u
    left join public.profiles p on p.id = u.id
    order by u.created_at;
end;
$$;

-- Admin: the most recent expenses of one account (read-only view).
create or replace function public.admin_user_expenses(target uuid)
returns table (
  id uuid,
  description text,
  amount numeric,
  category text,
  spent_on date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  return query
    select e.id, e.description, e.amount, e.category, e.spent_on
    from public.expenses e
    where e.user_id = target
    order by e.spent_on desc, e.created_at desc
    limit 50;
end;
$$;

-- Admin: change someone's role. Refuses to remove the last admin.
create or replace function public.admin_set_role(target uuid, new_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  if new_role not in ('admin', 'customer') then
    raise exception 'Role must be admin or customer.';
  end if;
  if new_role = 'customer'
     and (select role from public.profiles where id = target) = 'admin'
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'There must be at least one admin.';
  end if;
  insert into public.profiles (id, role) values (target, new_role)
  on conflict (id) do update set role = excluded.role;
end;
$$;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.admin_list_users() from public, anon;
revoke all on function public.admin_user_expenses(uuid) from public, anon;
revoke all on function public.admin_set_role(uuid, text) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_user_expenses(uuid) to authenticated;
grant execute on function public.admin_set_role(uuid, text) to authenticated;
