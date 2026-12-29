import { query } from "@/lib/db";
import { PLACE_SELECT_COLUMNS, mapPlaceRow, type PlaceRow } from "./place-row";
import type { NearbyPlace } from "@/types/place";

interface NearbyPlaceRow extends PlaceRow {
  distance_meters: string | number;
}

interface NearbyPlaceParams {
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

const NEARBY_PLACES_SQL = `
  select
    ${PLACE_SELECT_COLUMNS},
    ST_Distance(
      p.location,
      ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
    ) as distance_meters
  from public.places p
  where ST_DWithin(
    p.location,
    ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
    $3
  )
  order by distance_meters asc, p.id asc
`;

export async function findNearbyPlaces({
  latitude,
  longitude,
  radiusMeters,
}: NearbyPlaceParams): Promise<NearbyPlace[]> {
  const rows = await query<NearbyPlaceRow>(NEARBY_PLACES_SQL, [
    longitude,
    latitude,
    radiusMeters,
  ]);

  return rows.map((row) => ({
    ...mapPlaceRow(row),
    distanceMeters: Number(row.distance_meters),
  }));
}
