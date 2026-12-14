-- Mpempe (baby wishlist) schema.
--
-- The app shares a Supabase project (and its auth.users) with other apps, so
-- all its objects live in the "baby" schema and nothing here changes
-- auth.users or the public schema.
--
-- A list is shared by its members, for example two parents. Every table is
-- protected by row level security: a user reads and changes only the lists
-- they are a member of. Lists are created and joined through the functions
-- create_list and join_list, so there is no insert policy on lists or members.
-- Column grants (at the end) limit which columns a member can write, so the
-- keys that decide access (list_id, user_id, created_by, added_by) cannot be
-- changed through the Data API.
--
-- The schema must also be listed under "Exposed schemas" in the Supabase API
-- settings, so the Data API serves it.

create schema if not exists baby;

create table baby.lists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Secret part of the invite link. 128 random bits, so it cannot be guessed.
  invite_code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  -- Trunk size, budgets and rules for the specification checks. The app validates the shape.
  requirements jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table baby.members (
  list_id uuid not null references baby.lists (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  joined_at timestamptz not null default now(),
  primary key (list_id, user_id)
);
create index members_user_idx on baby.members (user_id);

create table baby.items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references baby.lists (id) on delete cascade,
  added_by uuid default auth.uid() references auth.users (id) on delete set null,
  category text not null default 'other' check (
    category in ('sleeping', 'changing', 'bathing', 'feeding', 'clothing', 'stroller', 'car_seat', 'carrier', 'health', 'other')
  ),
  -- Entry of the newborn checklist that this item covers, for example "bath_tub".
  checklist_key text check (char_length(checklist_key) <= 40),
  title text not null check (char_length(title) between 1 and 200),
  url text check (char_length(url) <= 2000 and url ~ '^https?://'),
  image_url text check (char_length(image_url) <= 2000 and image_url ~ '^https?://'),
  shop text check (char_length(shop) <= 100),
  brand text check (char_length(brand) <= 100),
  price numeric(10, 2) check (price >= 0),
  currency text check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'wanted' check (status in ('wanted', 'bought', 'gift')),
  priority text not null default 'must' check (priority in ('must', 'nice')),
  notes text check (char_length(notes) <= 2000),
  -- Specifications read from the product page or entered by a member. The app validates the shape.
  specs jsonb not null default '{}'::jsonb,
  -- Result of the last page read: done (AI read the specifications), partial
  -- (only the shop's product data), failed, or none (added without a link).
  read_status text not null default 'none' check (read_status in ('none', 'done', 'partial', 'failed')),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index items_list_idx on baby.items (list_id, created_at);

-- Page reads with the AI per user and day, to limit the cost. Only the
-- function use_ai_read changes it, so users cannot reset the count.
create table baby.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  reads int not null default 0,
  primary key (user_id, day)
);

-- Row level security ---------------------------------------------------------

alter table baby.lists enable row level security;
alter table baby.members enable row level security;
alter table baby.items enable row level security;
alter table baby.ai_usage enable row level security;

-- Security definer, so the policy on members can call it without recursion.
create function baby.is_member(lid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from baby.members m
    where m.list_id = lid and m.user_id = (select auth.uid())
  );
$$;

create policy "member reads list" on baby.lists
  for select to authenticated
  using (baby.is_member(id));

create policy "member changes list" on baby.lists
  for update to authenticated
  using (baby.is_member(id))
  with check (baby.is_member(id));

create policy "creator deletes list" on baby.lists
  for delete to authenticated
  using (created_by = (select auth.uid()));

create policy "member reads members" on baby.members
  for select to authenticated
  using (baby.is_member(list_id));

create policy "member changes own name" on baby.members
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- A member can leave, and the creator of the list can remove a member.
create policy "member leaves or creator removes" on baby.members
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from baby.lists l where l.id = list_id and l.created_by = (select auth.uid()))
  );

create policy "member manages items" on baby.items
  for all to authenticated
  using (baby.is_member(list_id))
  with check (baby.is_member(list_id));

-- No policy on ai_usage: only use_ai_read reads and changes it.

-- Functions -------------------------------------------------------------------

-- Creates a list and makes the caller its first member, in one transaction.
-- A user can create at most 3 lists, because every list starts a new set of
-- data and a user should not be able to create them without limit.
create function baby.create_list(list_name text, member_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  lid uuid;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  -- One create_list at a time per user, so parallel calls cannot all pass the count.
  perform pg_advisory_xact_lock(hashtext('baby.create_list:' || uid::text));
  if (select count(*) from baby.lists l where l.created_by = uid) >= 3 then
    raise exception 'list limit reached';
  end if;
  insert into baby.lists (name, created_by) values (list_name, uid) returning id into lid;
  insert into baby.members (list_id, user_id, display_name) values (lid, uid, nullif(member_name, ''));
  return lid;
end;
$$;

-- Joins the list of an invite code. Returns the list id, or null when the code is unknown.
create function baby.join_list(code text, member_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  lid uuid;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  select l.id into lid from baby.lists l where l.invite_code = code;
  if lid is null then
    return null;
  end if;
  insert into baby.members (list_id, user_id, display_name)
  values (lid, uid, nullif(member_name, ''))
  on conflict (list_id, user_id) do nothing;
  return lid;
end;
$$;

-- Counts one AI page read for the caller and returns false when the daily
-- limit is reached. The server passes the limit from its configuration. A
-- user who calls the function directly with a higher limit only raises their
-- own count, because the AI request itself is made by the server.
create function baby.use_ai_read(max_reads int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  n int;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  insert into baby.ai_usage as u (user_id, day, reads)
  values (uid, current_date, 1)
  on conflict (user_id, day) do update set reads = u.reads + 1
  where u.reads < max_reads
  returning u.reads into n;
  return n is not null;
end;
$$;

-- Data API access --------------------------------------------------------------
-- Only signed-in users use this schema, so anon gets no access at all.
-- Functions are executable by PUBLIC by default, which includes anon.
--
-- Signed-in users get column grants instead of table grants. A member can
-- change only the columns the app edits. The columns that decide access and
-- authorship are written by the functions above or by column defaults.

revoke execute on all functions in schema baby from public;
alter default privileges for role postgres in schema baby revoke execute on functions from public;

grant usage on schema baby to authenticated, service_role;

grant select, delete on baby.lists to authenticated;
grant update (name, requirements, invite_code) on baby.lists to authenticated;

grant select, delete on baby.members to authenticated;
grant update (display_name) on baby.members to authenticated;

grant select, delete on baby.items to authenticated;
grant insert (
  list_id, category, checklist_key, title, url, image_url, shop, brand, price, currency,
  status, priority, notes, specs, read_status, read_at
) on baby.items to authenticated;
grant update (
  category, checklist_key, title, url, image_url, shop, brand, price, currency,
  status, priority, notes, specs, read_status, read_at, updated_at
) on baby.items to authenticated;

-- ai_usage: no grant. Only use_ai_read uses it.

grant all on all tables in schema baby to service_role;
grant execute on all functions in schema baby to authenticated, service_role;
alter default privileges for role postgres in schema baby
  grant all on tables to service_role;
alter default privileges for role postgres in schema baby
  grant execute on functions to authenticated, service_role;
