-- Replace the placeholder email below before running this script in Supabase SQL Editor.
-- The email stays in Supabase and must not be copied into the public repository.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.admin_emails (
  email text primary key check (email = lower(email) and position('@' in email) > 1)
);
revoke all on private.admin_emails from public, anon, authenticated;

insert into private.admin_emails (email)
values ('your-admin-email@example.com')
on conflict (email) do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text,
  display_name text not null default '',
  bio text not null default '',
  avatar_path text not null default '',
  role text not null default 'member' check (role in ('member', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_length check (char_length(display_name) <= 80),
  constraint profiles_bio_length check (char_length(bio) <= 300)
);

alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists avatar_path text not null default '';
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

alter table public.profiles drop constraint if exists profiles_avatar_path_owner;
alter table public.profiles
  add constraint profiles_avatar_path_owner
  check (avatar_path = '' or avatar_path like 'avatars/' || id::text || '/%');

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select (id, username, display_name, avatar_path, role) on public.profiles to authenticated;
grant update (username, display_name, avatar_path) on public.profiles to authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.site_settings (
  id boolean primary key default true check (id is true),
  logo_path text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id) values (true)
on conflict (id) do nothing;

alter table public.site_settings enable row level security;
revoke all on public.site_settings from public, anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant update (logo_path) on public.site_settings to authenticated;

drop policy if exists site_settings_read_logo on public.site_settings;
create policy site_settings_read_logo
  on public.site_settings for select to anon, authenticated
  using (true);

drop policy if exists site_settings_update_admin on public.site_settings;
create policy site_settings_update_admin
  on public.site_settings for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ofm-media',
  'ofm-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = true,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ofm-chat-media',
  'ofm-chat-media',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

drop policy if exists ofm_media_public_read on storage.objects;
create policy ofm_media_public_read
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'ofm-media');

drop policy if exists ofm_media_upload_owner_or_admin on storage.objects;
create policy ofm_media_upload_owner_or_admin
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'ofm-media'
    and (
      ((storage.foldername(name))[1] = 'avatars' and (storage.foldername(name))[2] = (select auth.uid())::text)
      or ((storage.foldername(name))[1] = 'site' and (select public.is_admin()))
    )
  );

drop policy if exists ofm_media_update_owner_or_admin on storage.objects;
create policy ofm_media_update_owner_or_admin
  on storage.objects for update to authenticated
  using (
    bucket_id = 'ofm-media'
    and (
      ((storage.foldername(name))[1] = 'avatars' and (storage.foldername(name))[2] = (select auth.uid())::text)
      or ((storage.foldername(name))[1] = 'site' and (select public.is_admin()))
    )
  )
  with check (
    bucket_id = 'ofm-media'
    and (
      ((storage.foldername(name))[1] = 'avatars' and (storage.foldername(name))[2] = (select auth.uid())::text)
      or ((storage.foldername(name))[1] = 'site' and (select public.is_admin()))
    )
  );

drop policy if exists ofm_media_delete_owner_or_admin on storage.objects;
create policy ofm_media_delete_owner_or_admin
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'ofm-media'
    and (
      ((storage.foldername(name))[1] = 'avatars' and (storage.foldername(name))[2] = (select auth.uid())::text)
      or ((storage.foldername(name))[1] = 'site' and (select public.is_admin()))
    )
  );

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at
  before update on public.site_settings
  for each row execute procedure public.set_updated_at();

create table if not exists public.profile_details (
  id uuid primary key references public.profiles (id) on delete cascade,
  about text not null default '' check (char_length(about) <= 800),
  location text not null default '' check (char_length(location) <= 120),
  website_url text not null default '' check (
    char_length(website_url) <= 2048
    and (website_url = '' or website_url ~ '^https?://')
  ),
  updated_at timestamptz not null default now()
);

alter table public.profile_details enable row level security;
revoke all on public.profile_details from public, anon, authenticated;
grant select, insert, update on public.profile_details to authenticated;

drop policy if exists profile_details_read_self on public.profile_details;
create policy profile_details_read_self
  on public.profile_details for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists profile_details_insert_self on public.profile_details;
create policy profile_details_insert_self
  on public.profile_details for insert to authenticated
  with check (id = (select auth.uid()));

drop policy if exists profile_details_update_self on public.profile_details;
create policy profile_details_update_self
  on public.profile_details for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop trigger if exists profile_details_set_updated_at on public.profile_details;
create trigger profile_details_set_updated_at
  before update on public.profile_details
  for each row execute procedure public.set_updated_at();

insert into public.profile_details (id, about)
select id, bio
from public.profiles
where nullif(trim(bio), '') is not null
on conflict (id) do update
set about = excluded.about
where public.profile_details.about = '';

insert into public.profile_details (id)
select id from public.profiles
on conflict (id) do nothing;

update public.profiles set bio = '' where bio <> '';

create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.role() in ('authenticated', 'anon') and new.role is distinct from old.role then
    raise exception 'Profile roles cannot be changed by users';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute procedure public.protect_profile_role();

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

drop policy if exists profiles_read_members on public.profiles;
create policy profiles_read_members
  on public.profiles for select to authenticated
  using (true);

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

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

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 120),
  description text not null check (char_length(trim(description)) between 10 and 5000),
  platform text not null check (
    platform in ('instagram', 'tiktok', 'youtube', 'facebook', 'x', 'linkedin', 'whatsapp', 'telegram', 'chatteur')
  ),
  platforms text[] not null default '{}'::text[],
  view_count integer not null default 0,
  link text not null check (link ~ '^https?://'),
  created_by uuid references public.profiles (id) on delete set null,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.offers add column if not exists platforms text[] not null default '{}'::text[];
alter table public.offers add column if not exists view_count integer not null default 0;
alter table public.offers drop constraint if exists offers_platform_check;
alter table public.offers
  add constraint offers_platform_check check (
    platform in ('instagram', 'tiktok', 'youtube', 'facebook', 'x', 'linkedin', 'whatsapp', 'telegram', 'chatteur')
  );
alter table public.offers drop constraint if exists offers_view_count_nonnegative;
alter table public.offers
  add constraint offers_view_count_nonnegative check (view_count >= 0);

create or replace function public.normalize_offer_platforms()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  allowed_platforms constant text[] := array[
    'instagram', 'tiktok', 'youtube', 'facebook', 'x', 'linkedin', 'whatsapp', 'telegram', 'chatteur'
  ];
  unique_platform_count bigint;
begin
  if tg_op = 'UPDATE'
    and new.platform is distinct from old.platform
    and new.platforms is not distinct from old.platforms then
    new.platforms := array[new.platform];
  elsif new.platforms is null or cardinality(new.platforms) = 0 then
    new.platforms := array[new.platform];
  end if;

  if cardinality(new.platforms) not between 1 and 3 then
    raise exception 'Select between one and three offer categories';
  end if;

  if exists (
    select 1
    from unnest(new.platforms) as selected_platform(network_id)
    where network_id is null or not (network_id = any(allowed_platforms))
  ) then
    raise exception 'Offer category is not supported';
  end if;

  select count(distinct network_id)
  into unique_platform_count
  from unnest(new.platforms) as selected_platform(network_id);
  if unique_platform_count <> cardinality(new.platforms) then
    raise exception 'Offer categories must be unique';
  end if;

  new.platform := new.platforms[1];
  return new;
end;
$$;

drop trigger if exists offers_normalize_platforms on public.offers;
create trigger offers_normalize_platforms
  before insert or update on public.offers
  for each row execute procedure public.normalize_offer_platforms();

update public.offers
set platforms = array[platform]
where cardinality(platforms) = 0;

alter table public.offers drop constraint if exists offers_platforms_check;
alter table public.offers
  add constraint offers_platforms_check check (
    cardinality(platforms) between 1 and 3
    and platforms <@ array[
      'instagram', 'tiktok', 'youtube', 'facebook', 'x', 'linkedin', 'whatsapp', 'telegram', 'chatteur'
    ]::text[]
  );

create index if not exists offers_published_created_idx
  on public.offers (created_at desc) where is_published;

alter table public.offers enable row level security;
grant select, insert, update, delete on public.offers to authenticated;

drop policy if exists offers_read_published on public.offers;
create policy offers_read_published
  on public.offers for select to authenticated
  using (is_published or (select public.is_admin()));

drop policy if exists offers_insert_admin on public.offers;
create policy offers_insert_admin
  on public.offers for insert to authenticated
  with check ((select public.is_admin()) and created_by = (select auth.uid()));

drop policy if exists offers_update_admin on public.offers;
create policy offers_update_admin
  on public.offers for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists offers_delete_admin on public.offers;
create policy offers_delete_admin
  on public.offers for delete to authenticated
  using ((select public.is_admin()));

create table if not exists public.offer_views (
  offer_id uuid not null references public.offers (id) on delete cascade,
  viewer_id uuid not null,
  viewed_at timestamptz not null default now(),
  primary key (offer_id, viewer_id)
);

alter table public.offer_views enable row level security;
revoke all on public.offer_views from public, anon, authenticated;

create or replace function public.register_offer_view(p_offer_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_viewer_id uuid := auth.uid();
  inserted_count bigint;
  total_views integer;
begin
  if v_viewer_id is null then
    raise exception 'Authentication is required to record an offer view';
  end if;

  if not exists (
    select 1
    from public.offers
    where id = p_offer_id and is_published
  ) then
    raise exception 'Published offer not found';
  end if;

  insert into public.offer_views (offer_id, viewer_id)
  values (p_offer_id, v_viewer_id)
  on conflict (offer_id, viewer_id) do nothing;
  get diagnostics inserted_count = row_count;

  if inserted_count = 1 then
    update public.offers
    set view_count = view_count + 1
    where id = p_offer_id and is_published
    returning view_count into total_views;
  else
    select view_count
    into total_views
    from public.offers
    where id = p_offer_id and is_published;
  end if;

  if total_views is null then
    raise exception 'Published offer not found';
  end if;
  return total_views;
end;
$$;

revoke all on function public.register_offer_view(uuid) from public, anon, authenticated;
grant execute on function public.register_offer_view(uuid) to authenticated;

create table if not exists public.friendships (
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_a, user_b),
  constraint friendship_distinct_users check (user_a < user_b),
  constraint friendship_requester_is_participant check (requested_by = user_a or requested_by = user_b)
);

create index if not exists friendships_user_b_idx on public.friendships (user_b, status);
alter table public.friendships enable row level security;
grant select, insert, update, delete on public.friendships to authenticated;

create or replace function public.protect_friendship_participants()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.role() in ('authenticated', 'anon')
    and (new.user_a is distinct from old.user_a
      or new.user_b is distinct from old.user_b
      or new.requested_by is distinct from old.requested_by) then
    raise exception 'Friendship participants cannot be changed';
  end if;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists protect_friendship_participants on public.friendships;
create trigger protect_friendship_participants
  before update on public.friendships
  for each row execute procedure public.protect_friendship_participants();

drop policy if exists friendships_read_participants on public.friendships;
create policy friendships_read_participants
  on public.friendships for select to authenticated
  using ((select auth.uid()) = user_a or (select auth.uid()) = user_b);

drop policy if exists friendships_create_request on public.friendships;
create policy friendships_create_request
  on public.friendships for insert to authenticated
  with check (
    requested_by = (select auth.uid())
    and ((select auth.uid()) = user_a or (select auth.uid()) = user_b)
    and status = 'pending'
  );

drop policy if exists friendships_respond_request on public.friendships;
create policy friendships_respond_request
  on public.friendships for update to authenticated
  using (
    ((select auth.uid()) = user_a or (select auth.uid()) = user_b)
    and requested_by <> (select auth.uid())
    and status = 'pending'
  )
  with check (
    ((select auth.uid()) = user_a or (select auth.uid()) = user_b)
    and requested_by <> (select auth.uid())
    and status in ('accepted', 'declined')
  );

drop policy if exists friendships_delete_participant on public.friendships;
create policy friendships_delete_participant
  on public.friendships for delete to authenticated
  using ((select auth.uid()) = user_a or (select auth.uid()) = user_b);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid references public.profiles (id) on delete cascade,
  body text not null,
  image_path text not null default '',
  created_at timestamptz not null default now(),
  constraint messages_body_content_check check (
    char_length(trim(body)) between 0 and 2000
    and (char_length(trim(body)) > 0 or image_path <> '')
  ),
  constraint messages_image_path_owner check (
    image_path = '' or image_path ~ ('^messages/' || sender_id::text || '/[A-Za-z0-9-]+[.](jpg|png|webp|avif)$')
  )
);

alter table public.messages add column if not exists image_path text not null default '';
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages drop constraint if exists messages_body_content_check;
alter table public.messages
  add constraint messages_body_content_check check (
    char_length(trim(body)) between 0 and 2000
    and (char_length(trim(body)) > 0 or image_path <> '')
  );
alter table public.messages drop constraint if exists messages_image_path_owner;
alter table public.messages
  add constraint messages_image_path_owner check (
    image_path = '' or image_path ~ ('^messages/' || sender_id::text || '/[A-Za-z0-9-]+[.](jpg|png|webp|avif)$')
  );

create index if not exists messages_public_created_idx
  on public.messages (created_at desc) where recipient_id is null;
create index if not exists messages_private_created_idx
  on public.messages (sender_id, recipient_id, created_at desc) where recipient_id is not null;
create index if not exists messages_image_path_idx
  on public.messages (image_path) where image_path <> '';

alter table public.messages enable row level security;
grant select, insert, delete on public.messages to authenticated;
revoke update on public.messages from authenticated;
grant update (body) on public.messages to authenticated;

drop policy if exists messages_read_visible on public.messages;
create policy messages_read_visible
  on public.messages for select to authenticated
  using (
    recipient_id is null
    or (
      ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id)
      and exists (
        select 1 from public.friendships f
        where f.status = 'accepted'
          and (
            (f.user_a = sender_id and f.user_b = recipient_id)
            or (f.user_a = recipient_id and f.user_b = sender_id)
          )
      )
    )
  );

drop policy if exists messages_send_visible on public.messages;
create policy messages_send_visible
  on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      recipient_id is null
      or exists (
        select 1 from public.friendships f
        where f.status = 'accepted'
          and (
            (f.user_a = (select auth.uid()) and f.user_b = recipient_id)
            or (f.user_b = (select auth.uid()) and f.user_a = recipient_id)
          )
      )
    )
  );

drop policy if exists messages_delete_sender on public.messages;
create policy messages_delete_sender
  on public.messages for delete to authenticated
  using (sender_id = (select auth.uid()));

drop policy if exists messages_update_sender on public.messages;
create policy messages_update_sender
  on public.messages for update to authenticated
  using (sender_id = (select auth.uid()))
  with check (sender_id = (select auth.uid()));

drop policy if exists ofm_chat_media_read_message_participant on storage.objects;
create policy ofm_chat_media_read_message_participant
  on storage.objects for select to authenticated
  using (
    bucket_id = 'ofm-chat-media'
    and exists (
      select 1
      from public.messages m
      where m.image_path = storage.objects.name
    )
  );

drop policy if exists ofm_chat_media_upload_owner on storage.objects;
create policy ofm_chat_media_upload_owner
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'ofm-chat-media'
    and (storage.foldername(name))[1] = 'messages'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists ofm_chat_media_delete_owner on storage.objects;
create policy ofm_chat_media_delete_owner
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'ofm-chat-media'
    and (storage.foldername(name))[1] = 'messages'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

insert into public.profiles (id, username, display_name, role)
select
  u.id,
  private.generated_username(coalesce(
    nullif(u.raw_user_meta_data ->> 'full_name', ''),
    nullif(u.raw_user_meta_data ->> 'name', ''),
    split_part(coalesce(u.email, ''), '@', 1)
  ), u.id),
  left(coalesce(
    nullif(u.raw_user_meta_data ->> 'full_name', ''),
    nullif(u.raw_user_meta_data ->> 'name', ''),
    split_part(coalesce(u.email, ''), '@', 1)
  ), 80),
  case when exists (
    select 1 from private.admin_emails a
    where lower(a.email) = lower(u.email)
  ) then 'admin' else 'member' end
from auth.users u
on conflict (id) do nothing;

insert into public.profile_details (id)
select id from public.profiles
on conflict (id) do nothing;

update public.profiles p
set role = case when exists (
  select 1
  from auth.users u
  join private.admin_emails a on lower(a.email) = lower(u.email)
  where u.id = p.id
) then 'admin' else 'member' end;
