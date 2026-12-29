import { type NextRequest, NextResponse } from "next/server";
import { parseBoundsQuery } from "@/lib/validation";
import { findPlaces } from "@/queries/places";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const parsed = parseBoundsQuery(request.nextUrl.searchParams);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const places = await findPlaces({
    kind: "in-bounds",
    bounds: parsed.value,
  });
  return NextResponse.json({ places });
}
