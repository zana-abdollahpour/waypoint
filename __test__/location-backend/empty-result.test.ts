import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as getNearbyPlaces } from "@/app/api/places/nearby/route";
import { GET as getOnScreenPlaces } from "@/app/api/places/on-screen/route";
import {
  LOCATION_FIXTURE,
  requestPlaces,
  seedLocationFixture,
  type SeededLocationFixture,
} from "../helpers/location-fixture";

describe("location backend - empty result", () => {
  let fixture: SeededLocationFixture | undefined;

  beforeAll(async () => {
    fixture = await seedLocationFixture();
  });

  afterAll(async () => {
    if (fixture) {
      await fixture.cleanup();
    }
  });

  it("returns an empty result, not an error, far from all places", async () => {
    const nearbyParams = new URLSearchParams({
      lat: String(LOCATION_FIXTURE.farNearbyPoint.lat),
      lng: String(LOCATION_FIXTURE.farNearbyPoint.lng),
      radiusMeters: String(LOCATION_FIXTURE.farNearbyPoint.radiusMeters),
    });
    const nearby = await requestPlaces(
      getNearbyPlaces,
      `/api/places/nearby?${nearbyParams}`,
    );

    expect(nearby.status).toBe(200);
    expect(nearby.body).toEqual({ places: [] });

    const screenParams = new URLSearchParams({
      west: String(LOCATION_FIXTURE.farScreenBounds.west),
      south: String(LOCATION_FIXTURE.farScreenBounds.south),
      east: String(LOCATION_FIXTURE.farScreenBounds.east),
      north: String(LOCATION_FIXTURE.farScreenBounds.north),
    });
    const onScreen = await requestPlaces(
      getOnScreenPlaces,
      `/api/places/on-screen?${screenParams}`,
    );

    expect(onScreen.status).toBe(200);
    expect(onScreen.body).toEqual({ places: [] });
  });
});
