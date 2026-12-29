-- In-bounds places query: map rectangle filter in PostGIS.
create or replace function public.places_in_bounds(
  p_west double precision,
  p_south double precision,
  p_east double precision,
  p_north double precision
)
returns table (
  id uuid,
  guide_id uuid,
  name text,
  address text,
  notes text,
  rating double precision,
  category text,
  sort_order integer,
  lat double precision,
  lng double precision
)
language sql
stable
set search_path = public
as $$
  select
    p.id,
    p.guide_id,
    p.name,
    p.address,
    p.notes,
    p.rating::double precision as rating,
    p.category,
    p.sort_order,
    ST_Y(p.location::geometry) as lat,
    ST_X(p.location::geometry) as lng
  from public.places p
  where ST_Intersects(
    p.location,
    ST_MakeEnvelope(p_west, p_south, p_east, p_north, 4326)::geography
  )
  order by p.sort_order asc, p.id asc;
$$;
