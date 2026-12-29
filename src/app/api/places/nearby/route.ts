import { findNearbyPlaces } from "@/queries/places/nearby";

interface ParsedNumber {
  value: number;
  error: null;
}

interface ParsedNumberError {
  value: null;
  error: string;
}

type ParseResult = ParsedNumber | ParsedNumberError;

function parseNumberParam(
  searchParams: URLSearchParams,
  name: string,
): ParseResult {
  const raw = searchParams.get(name);
  if (raw === null || raw.trim() === "") {
    return { value: null, error: `Missing required parameter: ${name}` };
  }

  const value = Number(raw);
  if (!Number.isFinite(value)) {
    return { value: null, error: `Parameter ${name} must be a finite number` };
  }

  return { value, error: null };
}

function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);

  const lat = parseNumberParam(searchParams, "lat");
  if (lat.error !== null) {
    return jsonError(lat.error, 400);
  }
  if (lat.value < -90 || lat.value > 90) {
    return jsonError("Parameter lat must be between -90 and 90", 400);
  }

  const lng = parseNumberParam(searchParams, "lng");
  if (lng.error !== null) {
    return jsonError(lng.error, 400);
  }
  if (lng.value < -180 || lng.value > 180) {
    return jsonError("Parameter lng must be between -180 and 180", 400);
  }

  const radiusMeters = parseNumberParam(searchParams, "radiusMeters");
  if (radiusMeters.error !== null) {
    return jsonError(radiusMeters.error, 400);
  }
  if (radiusMeters.value <= 0) {
    return jsonError("Parameter radiusMeters must be greater than 0", 400);
  }

  const places = await findNearbyPlaces({
    latitude: lat.value,
    longitude: lng.value,
    radiusMeters: radiusMeters.value,
  });

  return Response.json({ places });
}
