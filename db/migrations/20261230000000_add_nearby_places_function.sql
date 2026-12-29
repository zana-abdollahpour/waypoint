-- Nearby places query: radius filter, distance calculation, and ordering in PostGIS.
create or replace function public.places_nearby(
  p_lat double precision,
  p_lng double precision,
  p_radius_meters double precision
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
  lng double precision,
  distance_meters double precision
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
    ST_X(p.location::geometry) as lng,
    ST_Distance(
      p.location,
      ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
    ) as distance_meters
  from public.places p
  where ST_DWithin(
    p.location,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    p_radius_meters
  )
  order by distance_meters asc, p.id asc;
$$;
