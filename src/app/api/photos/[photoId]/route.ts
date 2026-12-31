import { NextResponse, type NextRequest } from "next/server";
import { verifyPhotoSignature } from "@/lib/photo-urls";
import { findPhotoForServing } from "@/queries/photos";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ photoId: string }> },
): Promise<Response> {
  const { photoId } = await context.params;
  const expires = request.nextUrl.searchParams.get("expires");
  const signature = request.nextUrl.searchParams.get("signature");

  const verification = verifyPhotoSignature(photoId, expires, signature);
  if (!verification.ok) {
    return NextResponse.json(
      {
        error:
          verification.reason === "expired"
            ? "Photo link expired"
            : "Invalid photo link",
      },
      {
        status: 403,
        headers: {
          "Cache-Control": "no-store",
          "X-Photo-Error": verification.reason,
        },
      },
    );
  }

  const photo = await findPhotoForServing(photoId);
  if (!photo) {
    return NextResponse.json(
      { error: "Photo not found" },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const remainingSeconds = Math.max(
    0,
    Math.floor((verification.expiresAt - Date.now()) / 1000),
  );

  return new Response(new Uint8Array(photo.data), {
    status: 200,
    headers: {
      "Content-Type": photo.mimeType,
      "Content-Length": String(photo.data.byteLength),
      "Cache-Control": `private, max-age=${remainingSeconds}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
