import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { Pool, type PoolClient } from "pg";

export interface PlaceResponse {
  id: string;
  name: string;
  lat: number;
  lng: number;
  distanceMeters?: number;
}

export interface PlacesResponse {
  places: PlaceResponse[];
}

export type PlaceRouteHandler = (request: NextRequest) => Promise<Response>;

export interface SeededLocationFixture {
  placeAId: string;
  placeBId: string;
  cleanup: () => Promise<void>;
}

export const LOCATION_FIXTURE = {
  origin: { lat: 40, lng: -74 },
  placeADistanceMeters: 500,
  placeBDistanceMeters: 5000,
  nearbyRadiusMeters: 1000,
  screenBounds: {
    west: -74.01,
    south: 39.995,
    east: -73.99,
    north: 40.005,
  },
  farNearbyPoint: { lat: 0, lng: 0, radiusMeters: 1000 },
  farScreenBounds: {
    west: -1,
    south: -1,
    east: 1,
    north: 1,
  },
} as const;

async function insertPlace(
  client: PoolClient,
  guideId: string,
  name: string,
  sortOrder: number,
  distanceMeters: number,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into public.places (guide_id, name, sort_order, location)
     values (
       $1,
       $2,
       $3,
       ST_Project(
         ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography,
         $6::double precision,
         0::double precision
       )
     )
     returning id`,
    [
      guideId,
      name,
      sortOrder,
      LOCATION_FIXTURE.origin.lng,
      LOCATION_FIXTURE.origin.lat,
      distanceMeters,
    ],
  );
  return result.rows[0].id;
}

export async function seedLocationFixture(): Promise<SeededLocationFixture> {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const testUserId = randomUUID();
  const client = await pool.connect();

  try {
    await client.query("begin");
    await client.query("select set_config('app.user_id', $1, true)", [
      testUserId,
    ]);
    await client.query(
      `insert into public.users (id, handle, display_name, email, password_hash)
       values ($1, $2, $3, $4, $5)`,
      [
        testUserId,
        `location-test-${testUserId}`,
        "Location Test Agent",
        `location-test-${testUserId}@example.com`,
        // bcrypt hash of the fixture password "test-password"
        "$2b$10$JaXCCh4PSkhbRkA8JPF0Gu89A6iJPwelJk4fqAkgEyRfYzN8dBb9i",
      ],
    );
    const guideResult = await client.query<{ id: string }>(
      `insert into public.guides (user_id, title, is_public)
       values ($1, $2, true)
       returning id`,
      [testUserId, "Location Backend Test"],
    );
    const guideId = guideResult.rows[0].id;
    const placeAId = await insertPlace(
      client,
      guideId,
      "Place A",
      1,
      LOCATION_FIXTURE.placeADistanceMeters,
    );
    const placeBId = await insertPlace(
      client,
      guideId,
      "Place B",
      2,
      LOCATION_FIXTURE.placeBDistanceMeters,
    );
    await client.query("commit");

    return {
      placeAId,
      placeBId,
      async cleanup() {
        const cleanupClient = await pool.connect();
        try {
          await cleanupClient.query("begin");
          await cleanupClient.query("select set_config('app.user_id', $1, true)", [
            testUserId,
          ]);
          await cleanupClient.query(
            `delete from public.places
             where guide_id in (
               select id from public.guides where user_id = $1
             )`,
            [testUserId],
          );
          await cleanupClient.query(
            "delete from public.guides where user_id = $1",
            [testUserId],
          );
          await cleanupClient.query(
            "delete from public.users where id = $1",
            [testUserId],
          );
          await cleanupClient.query("commit");
        } catch (error) {
          await cleanupClient.query("rollback");
          throw error;
        } finally {
          cleanupClient.release();
          await pool.end();
        }
      },
    };
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function requestPlaces(
  handler: PlaceRouteHandler,
  path: string,
): Promise<{ status: number; body: PlacesResponse }> {
  const response = await handler(new NextRequest(`http://localhost${path}`));
  const body = (await response.json()) as PlacesResponse;
  return { status: response.status, body };
}
