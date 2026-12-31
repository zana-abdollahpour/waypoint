import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

export interface SignedPhotoLink {
  url: string;
  expiresAt: number;
}

export type PhotoSignatureVerification =
  | { ok: true; expiresAt: number }
  | { ok: false; reason: "expired" | "invalid" };

function signatureFor(photoId: string, expiresAt: number): string {
  return createHmac("sha256", env.photoSigningSecret)
    .update(`${photoId}:${expiresAt}`)
    .digest("base64url");
}

export function createSignedPhotoUrl(
  photoId: string,
  now: number = Date.now(),
  ttlSeconds: number = env.photoUrlTtlSeconds,
): SignedPhotoLink {
  const expiresAt = now + ttlSeconds * 1000;
  const signature = signatureFor(photoId, expiresAt);
  const params = new URLSearchParams({
    expires: String(expiresAt),
    signature,
  });
  return {
    url: `/api/photos/${encodeURIComponent(photoId)}?${params.toString()}`,
    expiresAt,
  };
}

export function verifyPhotoSignature(
  photoId: string,
  expiresRaw: string | null,
  signature: string | null,
  now: number = Date.now(),
): PhotoSignatureVerification {
  if (!expiresRaw || !signature || !/^\d+$/.test(expiresRaw)) {
    return { ok: false, reason: "invalid" };
  }

  const expiresAt = Number.parseInt(expiresRaw, 10);
  if (!Number.isSafeInteger(expiresAt)) {
    return { ok: false, reason: "invalid" };
  }

  const expected = signatureFor(photoId, expiresAt);
  if (signature.length !== expected.length) {
    return { ok: false, reason: "invalid" };
  }

  const providedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return { ok: false, reason: "invalid" };
  }

  if (now >= expiresAt) {
    return { ok: false, reason: "expired" };
  }

  return { ok: true, expiresAt };
}
