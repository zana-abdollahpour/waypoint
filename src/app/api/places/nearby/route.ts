import { parseNearbyQuery } from "@/lib/validation";
import { findPlaces } from "@/queries/places";

function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

export async function GET(request: Request): Promise<Response> {
  const parsed = parseNearbyQuery(new URL(request.url).searchParams);
  if (!parsed.ok) {
    return jsonError(parsed.error, 400);
  }

  const places = await findPlaces({
    kind: "nearby",
    lat: parsed.value.lat,
    lng: parsed.value.lng,
    radiusMeters: parsed.value.radiusMeters,
  });

  return Response.json({ places });
}
