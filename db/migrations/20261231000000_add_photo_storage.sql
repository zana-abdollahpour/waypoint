-- Private photo storage in Postgres. Objects are only served through
-- time-limited signed URLs generated on the server.

create schema if not exists storage;

create table storage.objects (
  path text primary key,
  mime_type text not null,
  data bytea not null,
  byte_size integer not null check (byte_size >= 0),
  created_at timestamptz not null default now()
);

alter table storage.objects enable row level security;
alter table storage.objects force row level security;

-- Objects are readable when the matching photo belongs to the user's own
-- guide or to a public guide.
create policy "Anyone can read photos of own or public guides"
on storage.objects for select
using (
  exists (
    select 1
    from public.photos ph
    join public.places p on p.id = ph.place_id
    join public.guides g on g.id = p.guide_id
    where ph.storage_path = objects.path
      and (g.is_public or g.user_id = public.current_user_id())
  )
);

create policy "Users can create photos in own guides"
on storage.objects for insert
with check (
  exists (
    select 1
    from public.photos ph
    join public.places p on p.id = ph.place_id
    join public.guides g on g.id = p.guide_id
    where ph.storage_path = objects.path
      and g.user_id = public.current_user_id()
  )
);

create policy "Users can update photos in own guides"
on storage.objects for update
using (
  exists (
    select 1
    from public.photos ph
    join public.places p on p.id = ph.place_id
    join public.guides g on g.id = p.guide_id
    where ph.storage_path = objects.path
      and g.user_id = public.current_user_id()
  )
)
with check (
  exists (
    select 1
    from public.photos ph
    join public.places p on p.id = ph.place_id
    join public.guides g on g.id = p.guide_id
    where ph.storage_path = objects.path
      and g.user_id = public.current_user_id()
  )
);

create policy "Users can delete photos in own guides"
on storage.objects for delete
using (
  exists (
    select 1
    from public.photos ph
    join public.places p on p.id = ph.place_id
    join public.guides g on g.id = p.guide_id
    where ph.storage_path = objects.path
      and g.user_id = public.current_user_id()
  )
);

grant usage on schema storage to public;
grant select, insert, update, delete on storage.objects to public;
