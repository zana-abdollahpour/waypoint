import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as getNearbyPlaces } from "@/app/api/places/nearby/route";
import {
  LOCATION_FIXTURE,
  requestPlaces,
  seedLocationFixture,
  type SeededLocationFixture,
} from "../helpers/location-fixture";

describe("location backend - nearby", () => {
  let fixture: SeededLocationFixture | undefined;

  beforeAll(async () => {
    fixture = await seedLocationFixture();
  });

  afterAll(async () => {
    if (fixture) {
      await fixture.cleanup();
    }
  });

  it("returns nearby Place A, omits Place B, and reports A's distance within 5% of 500m", async () => {
    const seeded = fixture;
    if (!seeded) {
      throw new Error("Location fixture was not seeded");
    }

    const params = new URLSearchParams({
      lat: String(LOCATION_FIXTURE.origin.lat),
      lng: String(LOCATION_FIXTURE.origin.lng),
      radiusMeters: String(LOCATION_FIXTURE.nearbyRadiusMeters),
    });

    const { status, body } = await requestPlaces(
      getNearbyPlaces,
      `/api/places/nearby?${params}`,
    );

    expect(status).toBe(200);
    const ids = body.places.map((place) => place.id);
    expect(ids).toContain(seeded.placeAId);
    expect(ids).not.toContain(seeded.placeBId);

    const placeA = body.places.find((place) => place.id === seeded.placeAId);
    expect(placeA).toBeDefined();
    expect(placeA?.name).toBe("Place A");
    expect(placeA?.distanceMeters).toBeTypeOf("number");

    const distance = placeA?.distanceMeters ?? Number.NaN;
    expect(distance).toBeGreaterThanOrEqual(
      LOCATION_FIXTURE.placeADistanceMeters * 0.95,
    );
    expect(distance).toBeLessThanOrEqual(
      LOCATION_FIXTURE.placeADistanceMeters * 1.05,
    );
  });
});
