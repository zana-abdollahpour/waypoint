import { type NextRequest, NextResponse } from "next/server";
import { getOnScreenPlaces } from "@/queries/places/on-screen";
import type { BoundingBox } from "@/types/place";

export const dynamic = "force-dynamic";

type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

function parseSingleNumber(
  searchParams: URLSearchParams,
  name: string,
): ParseResult<number> {
  const values = searchParams.getAll(name);
  if (values.length === 0) {
    return { ok: false, error: `Missing required query parameter: ${name}` };
  }
  if (values.length > 1) {
    return { ok: false, error: `Query parameter ${name} must be provided once` };
  }

  const raw = values[0].trim();
  if (raw === "") {
    return { ok: false, error: `Query parameter ${name} must be a finite number` };
  }

  const value = Number(raw);
  if (!Number.isFinite(value)) {
    return { ok: false, error: `Query parameter ${name} must be a finite number` };
  }
  return { ok: true, value };
}

function parseBounds(searchParams: URLSearchParams): ParseResult<BoundingBox> {
  const west = parseSingleNumber(searchParams, "west");
  if (!west.ok) return west;
  const south = parseSingleNumber(searchParams, "south");
  if (!south.ok) return south;
  const east = parseSingleNumber(searchParams, "east");
  if (!east.ok) return east;
  const north = parseSingleNumber(searchParams, "north");
  if (!north.ok) return north;

  if (south.value < -90 || south.value > 90) {
    return { ok: false, error: "Query parameter south must be between -90 and 90" };
  }
  if (north.value < -90 || north.value > 90) {
    return { ok: false, error: "Query parameter north must be between -90 and 90" };
  }
  if (west.value < -180 || west.value > 180) {
    return { ok: false, error: "Query parameter west must be between -180 and 180" };
  }
  if (east.value < -180 || east.value > 180) {
    return { ok: false, error: "Query parameter east must be between -180 and 180" };
  }
  if (south.value > north.value) {
    return { ok: false, error: "Query parameter south must be less than or equal to north" };
  }
  if (west.value > east.value) {
    return { ok: false, error: "Query parameter west must be less than or equal to east" };
  }

  return {
    ok: true,
    value: {
      west: west.value,
      south: south.value,
      east: east.value,
      north: north.value,
    },
  };
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const bounds = parseBounds(request.nextUrl.searchParams);
  if (!bounds.ok) {
    return NextResponse.json({ error: bounds.error }, { status: 400 });
  }

  const places = await getOnScreenPlaces(bounds.value);
  return NextResponse.json({ places });
}
