begin;

alter table public.profiles add column if not exists username text;

create or replace function private.generated_username(seed text, account_id uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(coalesce(
    nullif(trim(both '._' from lower(regexp_replace(coalesce(seed, ''), '[^a-z0-9._]+', '_', 'g'))), ''),
    'va'
  ), 11) || '_' || left(replace(account_id::text, '-', ''), 12);
$$;

create or replace function public.ensure_profile_username()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.username is null
     or new.username !~ '^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$' then
    new.username := private.generated_username(new.display_name, new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_ensure_username on public.profiles;
create trigger profiles_ensure_username
  before insert on public.profiles
  for each row execute procedure public.ensure_profile_username();

update public.profiles
set username = private.generated_username(display_name, id)
where username is null
   or username !~ '^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$';

alter table public.profiles alter column username set not null;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles
  add constraint profiles_username_format
  check (username ~ '^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$');
create unique index if not exists profiles_username_unique_idx on public.profiles (username);

grant select (username) on public.profiles to authenticated;
grant update (username) on public.profiles to authenticated;

create table if not exists public.login_presence (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  last_seen_at timestamptz not null default now(),
  country_checked_at timestamptz
);

create index if not exists login_presence_last_seen_idx
  on public.login_presence (last_seen_at desc);
alter table public.login_presence enable row level security;
revoke all on public.login_presence from public, anon, authenticated;
grant select (country_code, last_seen_at) on public.login_presence to authenticated;
grant all on public.login_presence to service_role;

drop policy if exists login_presence_read_admin on public.login_presence;
create policy login_presence_read_admin
  on public.login_presence for select to authenticated
  using ((select public.is_admin()));

create or replace function public.admin_login_country_stats()
returns table (country_code text, active_users bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select presence.country_code, count(*)::bigint
  from public.login_presence presence
  where presence.last_seen_at >= now() - interval '5 minutes'
  group by presence.country_code;
$$;
revoke all on function public.admin_login_country_stats() from public, anon;
grant execute on function public.admin_login_country_stats() to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_role text := 'member';
  account_username text;
begin
  if new.email is not null and exists (
    select 1 from private.admin_emails a
    where lower(a.email) = lower(new.email)
  ) then
    account_role := 'admin';
  end if;

  account_username := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  if coalesce(new.raw_app_meta_data ->> 'provider', '') <> 'email'
     or account_username = '' then
    account_username := private.generated_username(coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ), new.id);
  end if;

  insert into public.profiles (id, username, display_name, role)
  values (
    new.id,
    account_username,
    left(coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ), 80),
    account_role
  )
  on conflict (id) do nothing;

  insert into public.profile_details (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

commit;
