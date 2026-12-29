import { type NextRequest, NextResponse } from "next/server";
import { parseBoundsQuery } from "@/lib/validation";
import { getOnScreenPlaces } from "@/queries/places/on-screen";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const parsed = parseBoundsQuery(request.nextUrl.searchParams);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const places = await getOnScreenPlaces(parsed.value);
  return NextResponse.json({ places });
}
