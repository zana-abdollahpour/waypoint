import type { QueryResultRow } from "pg";
import { query } from "@/lib/db";
import type {
  BoundingBox,
  GuidePlace,
  GuideSummary,
  NearbyPlace,
  Place,
} from "@/types/place";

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

interface GuidePlaceRow extends PlaceRow {
  photo_path: string | null;
}

interface GuideRow extends QueryResultRow {
  id: string;
  title: string;
  description: string | null;
  slug: string;
  cover_photo_url: string | null;
  is_public: boolean;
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
    ST_X(p.location::geometry) as lng,
    (
      select ph.storage_path
      from public.photos ph
      where ph.place_id = p.id
      order by ph.sort_order asc, ph.id asc
      limit 1
    ) as photo_path
  from public.places p
  join public.guides g on g.id = p.guide_id
  where g.slug = $1
  order by p.sort_order asc, p.id asc
`;

const GUIDE_BY_SLUG_SQL = `
  select id, title, description, slug, cover_photo_url, is_public
  from public.guides
  where slug = $1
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

export async function findGuideBySlug(
  guideSlug: string,
): Promise<GuideSummary | null> {
  const rows = await query<GuideRow>(GUIDE_BY_SLUG_SQL, [guideSlug]);
  const row = rows[0];
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    slug: row.slug,
    coverPhotoUrl: row.cover_photo_url,
    isPublic: row.is_public,
  };
}

export async function findGuidePlaces(guideSlug: string): Promise<GuidePlace[]> {
  const rows = await query<GuidePlaceRow>(GUIDE_PLACES_BY_SLUG_SQL, [guideSlug]);
  return rows.map((row) => ({
    ...mapPlaceRow(row),
    photoPath: row.photo_path,
  }));
}
