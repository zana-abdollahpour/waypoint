import { NextResponse, type NextRequest } from "next/server";
import { createSignedPhotoUrl } from "@/lib/photo-urls";
import { photoExists } from "@/queries/photos";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ photoId: string }> },
): Promise<NextResponse> {
  const { photoId } = await context.params;

  if (!(await photoExists(photoId))) {
    return NextResponse.json(
      { error: "Photo not found" },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const link = createSignedPhotoUrl(photoId);
  return NextResponse.json(link, {
    headers: { "Cache-Control": "no-store" },
  });
}
