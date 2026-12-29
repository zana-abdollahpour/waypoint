-- Waypoint initial schema (plain PostgreSQL)
-- PostGIS must be enabled before creating the geography column.

create extension if not exists postgis;

-- The application sets the authenticated user per transaction:
--   select set_config('app.user_id', '<user-uuid>', true);
create or replace function public.current_user_id()
returns uuid
language sql
stable
set search_path = ''
as $$
  select nullif(current_setting('app.user_id', true), '')::uuid;
$$;

-- URL-safe, lowercase slug generator.
create or replace function public.slugify(input text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    nullif(
      trim(both '-' from regexp_replace(lower(coalesce(input, '')), '[^a-z0-9]+', '-', 'g')),
      ''
    ),
    'guide'
  );
$$;

create table public.users (
  id uuid primary key default gen_random_uuid(),
  handle text not null unique,
  display_name text not null
);

create table public.guides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  title text not null,
  description text,
  cover_photo_url text,
  is_public boolean not null default false,
  slug text not null unique
);

create table public.places (
  id uuid primary key default gen_random_uuid(),
  guide_id uuid not null references public.guides (id) on delete cascade,
  name text not null,
  address text,
  notes text,
  rating numeric(2, 1),
  category text,
  sort_order integer not null default 0,
  location geography(Point, 4326) not null
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  storage_path text not null,
  caption text,
  sort_order integer not null default 0
);

-- Generate a unique, URL-safe slug whenever a guide is created.
-- Runs as the schema owner so it can check slugs across all guides.
create or replace function public.set_guide_slug()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_slug text := public.slugify(new.title);
  candidate text := base_slug;
  suffix integer := 2;
begin
  while exists (
    select 1
    from public.guides
    where slug = candidate
      and id is distinct from new.id
  ) loop
    candidate := base_slug || '-' || suffix;
    suffix := suffix + 1;
  end loop;

  new.slug := candidate;
  return new;
end;
$$;

create trigger guides_set_slug
before insert on public.guides
for each row
execute function public.set_guide_slug();

-- Spatial index for nearby / viewport queries.
create index places_location_gix
  on public.places using gist (location);

-- Supporting indexes for foreign keys.
create index guides_user_id_idx on public.guides (user_id);
create index places_guide_id_idx on public.places (guide_id);
create index photos_place_id_idx on public.photos (place_id);

-- Row Level Security.
alter table public.users enable row level security;
alter table public.guides enable row level security;
alter table public.places enable row level security;
alter table public.photos enable row level security;

-- Also enforce policies when the connecting role owns the tables.
-- Superusers and roles with BYPASSRLS still bypass RLS.
alter table public.users force row level security;
alter table public.guides force row level security;
alter table public.places force row level security;
alter table public.photos force row level security;

-- users: a user can only read and write their own profile.
create policy "Users can read own profile"
on public.users for select
using (id = public.current_user_id());

create policy "Users can insert own profile"
on public.users for insert
with check (id = public.current_user_id());

create policy "Users can update own profile"
on public.users for update
using (id = public.current_user_id())
with check (id = public.current_user_id());

create policy "Users can delete own profile"
on public.users for delete
using (id = public.current_user_id());

-- guides: owners read/write their own; anyone reads public guides.
create policy "Anyone can read own or public guides"
on public.guides for select
using (is_public or user_id = public.current_user_id());

create policy "Users can create own guides"
on public.guides for insert
with check (user_id = public.current_user_id());

create policy "Users can update own guides"
on public.guides for update
using (user_id = public.current_user_id())
with check (user_id = public.current_user_id());

create policy "Users can delete own guides"
on public.guides for delete
using (user_id = public.current_user_id());

-- places: readable through own or public guides; writable only through own guides.
create policy "Anyone can read places of own or public guides"
on public.places for select
using (
  exists (
    select 1
    from public.guides g
    where g.id = places.guide_id
      and (g.is_public or g.user_id = public.current_user_id())
  )
);

create policy "Users can create places in own guides"
on public.places for insert
with check (
  exists (
    select 1
    from public.guides g
    where g.id = places.guide_id
      and g.user_id = public.current_user_id()
  )
);

create policy "Users can update places in own guides"
on public.places for update
using (
  exists (
    select 1
    from public.guides g
    where g.id = places.guide_id
      and g.user_id = public.current_user_id()
  )
)
with check (
  exists (
    select 1
    from public.guides g
    where g.id = places.guide_id
      and g.user_id = public.current_user_id()
  )
);

create policy "Users can delete places in own guides"
on public.places for delete
using (
  exists (
    select 1
    from public.guides g
    where g.id = places.guide_id
      and g.user_id = public.current_user_id()
  )
);

-- photos: readable through own or public guides; writable only through own guides.
create policy "Anyone can read photos of own or public guides"
on public.photos for select
using (
  exists (
    select 1
    from public.places p
    join public.guides g on g.id = p.guide_id
    where p.id = photos.place_id
      and (g.is_public or g.user_id = public.current_user_id())
  )
);

create policy "Users can create photos in own guides"
on public.photos for insert
with check (
  exists (
    select 1
    from public.places p
    join public.guides g on g.id = p.guide_id
    where p.id = photos.place_id
      and g.user_id = public.current_user_id()
  )
);

create policy "Users can update photos in own guides"
on public.photos for update
using (
  exists (
    select 1
    from public.places p
    join public.guides g on g.id = p.guide_id
    where p.id = photos.place_id
      and g.user_id = public.current_user_id()
  )
)
with check (
  exists (
    select 1
    from public.places p
    join public.guides g on g.id = p.guide_id
    where p.id = photos.place_id
      and g.user_id = public.current_user_id()
  )
);

create policy "Users can delete photos in own guides"
on public.photos for delete
using (
  exists (
    select 1
    from public.places p
    join public.guides g on g.id = p.guide_id
    where p.id = photos.place_id
      and g.user_id = public.current_user_id()
  )
);

-- Plain PostgreSQL has no built-in anon/authenticated roles; grants apply to
-- all roles, and RLS policies decide what each session can read or write.
grant usage on schema public to public;
grant select, insert, update, delete on public.users, public.guides, public.places, public.photos to public;
