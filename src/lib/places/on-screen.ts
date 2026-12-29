import { query } from "@/lib/db";
import { mapPlaceRow, PLACE_SELECT_COLUMNS, type PlaceRow } from "./place-row";
import type { Place } from "./types";

export interface BoundingBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export async function getOnScreenPlaces(
  bounds: BoundingBox,
): Promise<Place[]> {
  const rows = await query<PlaceRow>(
    `
    SELECT ${PLACE_SELECT_COLUMNS}
    FROM public.places p
    WHERE ST_Intersects(
      p.location,
      ST_MakeEnvelope($1, $2, $3, $4, 4326)::geography
    )
    ORDER BY p.sort_order ASC, p.id ASC
    `,
    [bounds.west, bounds.south, bounds.east, bounds.north],
  );
  return rows.map(mapPlaceRow);
}
