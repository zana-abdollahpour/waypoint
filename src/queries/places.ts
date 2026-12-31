import type { QueryResultRow } from "pg";
import { query } from "@/lib/db";
import type { BoundingBox, NearbyPlace, Place } from "@/types/place";

interface PlaceRow extends QueryResultRow {
  id: string;
  guide_id: string;
  name: string;
  address: string | null;
  notes: string | null;
  rating: number | null;
  category: string | null;
  sort_order: number;
  lat: number;
  lng: number;
}

interface NearbyPlaceRow extends PlaceRow {
  distance_meters: number;
}

const PLACE_COLUMNS = `
  id,
  guide_id,
  name,
  address,
  notes,
  rating,
  category,
  sort_order,
  lat,
  lng
`;

const NEARBY_PLACES_SQL = `
  select ${PLACE_COLUMNS}, distance_meters
  from public.places_nearby($1, $2, $3)
`;

const IN_BOUNDS_PLACES_SQL = `
  select ${PLACE_COLUMNS}
  from public.places_in_bounds($1, $2, $3, $4)
`;

const GUIDE_PLACES_BY_SLUG_SQL = `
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
  join public.guides g on g.id = p.guide_id
  where g.slug = $1
  order by p.sort_order asc, p.id asc
`;

function mapPlaceRow(row: PlaceRow): Place {
  return {
    id: row.id,
    guideId: row.guide_id,
    name: row.name,
    address: row.address,
    notes: row.notes,
    rating: row.rating,
    category: row.category,
    sortOrder: row.sort_order,
    lat: row.lat,
    lng: row.lng,
  };
}

export interface NearbyQuery {
  kind: "nearby";
  lat: number;
  lng: number;
  radiusMeters: number;
}

export interface InBoundsQuery {
  kind: "in-bounds";
  bounds: BoundingBox;
}

export type PlaceQuery = NearbyQuery | InBoundsQuery;

export async function findPlaces(query: NearbyQuery): Promise<NearbyPlace[]>;
export async function findPlaces(query: InBoundsQuery): Promise<Place[]>;
export async function findPlaces(
  placeQuery: PlaceQuery,
): Promise<Place[]> {
  if (placeQuery.kind === "nearby") {
    const rows = await query<NearbyPlaceRow>(NEARBY_PLACES_SQL, [
      placeQuery.lat,
      placeQuery.lng,
      placeQuery.radiusMeters,
    ]);

    return rows.map((row) => ({
      ...mapPlaceRow(row),
      distanceMeters: row.distance_meters,
    }));
  }

  const { west, south, east, north } = placeQuery.bounds;
  const rows = await query<PlaceRow>(IN_BOUNDS_PLACES_SQL, [
    west,
    south,
    east,
    north,
  ]);
  return rows.map(mapPlaceRow);
}

export async function findGuidePlaces(guideSlug: string): Promise<Place[]> {
  const rows = await query<PlaceRow>(GUIDE_PLACES_BY_SLUG_SQL, [guideSlug]);
  return rows.map(mapPlaceRow);
}
