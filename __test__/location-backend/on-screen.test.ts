import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as getOnScreenPlaces } from "@/app/api/places/on-screen/route";
import {
  LOCATION_FIXTURE,
  requestPlaces,
  seedLocationFixture,
  type SeededLocationFixture,
} from "../helpers/location-fixture";

describe("location backend - on-screen", () => {
  let fixture: SeededLocationFixture | undefined;

  beforeAll(async () => {
    fixture = await seedLocationFixture();
  });

  afterAll(async () => {
    if (fixture) {
      await fixture.cleanup();
    }
  });

  it("returns Place A only for an on-screen area covering A but not B", async () => {
    const seeded = fixture;
    if (!seeded) {
      throw new Error("Location fixture was not seeded");
    }

    const params = new URLSearchParams({
      west: String(LOCATION_FIXTURE.screenBounds.west),
      south: String(LOCATION_FIXTURE.screenBounds.south),
      east: String(LOCATION_FIXTURE.screenBounds.east),
      north: String(LOCATION_FIXTURE.screenBounds.north),
    });

    const { status, body } = await requestPlaces(
      getOnScreenPlaces,
      `/api/places/on-screen?${params}`,
    );

    expect(status).toBe(200);
    expect(body.places.map((place) => place.id)).toEqual([seeded.placeAId]);
    expect(body.places[0]?.name).toBe("Place A");
  });
});
