import type { QueryResultRow } from "pg";
import type { Place } from "@/types/place";

export interface PlaceRow extends QueryResultRow {
  id: string;
  guide_id: string;
  name: string;
  address: string | null;
  notes: string | null;
  rating: string | number | null;
  category: string | null;
  sort_order: number;
  latitude: number;
  longitude: number;
}

export const PLACE_SELECT_COLUMNS = `
  p.id,
  p.guide_id,
  p.name,
  p.address,
  p.notes,
  p.rating,
  p.category,
  p.sort_order,
  ST_Y(p.location::geometry) AS latitude,
  ST_X(p.location::geometry) AS longitude
`;

export function mapPlaceRow(row: PlaceRow): Place {
  return {
    id: row.id,
    guideId: row.guide_id,
    name: row.name,
    address: row.address,
    notes: row.notes,
    rating: row.rating === null ? null : Number(row.rating),
    category: row.category,
    sortOrder: row.sort_order,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
  };
}
