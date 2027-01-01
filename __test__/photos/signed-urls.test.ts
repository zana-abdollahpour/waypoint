import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";
import { GET as servePhoto } from "@/app/api/photos/[photoId]/route";
import { GET as refreshPhotoUrl } from "@/app/api/photos/[photoId]/url/route";
import { createSignedPhotoUrl, verifyPhotoSignature } from "@/lib/photo-urls";

describe("signed photo urls", () => {
  it("verifies a fresh signature and rejects tampered or expired links", () => {
    const now = 1_800_000_000_000;
    const link = createSignedPhotoUrl("photo-1", now, 60);
    const url = new URL(link.url, "http://localhost");
    const expires = url.searchParams.get("expires");
    const signature = url.searchParams.get("signature");

    expect(verifyPhotoSignature("photo-1", expires, signature, now + 1000)).toEqual({
      ok: true,
      expiresAt: link.expiresAt,
    });
    expect(verifyPhotoSignature("photo-2", expires, signature, now + 1000)).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(
      verifyPhotoSignature("photo-1", expires, "tampered", now + 1000),
    ).toEqual({ ok: false, reason: "invalid" });
    expect(
      verifyPhotoSignature("photo-1", expires, signature, link.expiresAt + 1),
    ).toEqual({ ok: false, reason: "expired" });
  });

  it("serves bytes through a signed link and refreshes an expired one", async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const userId = randomUUID();
    const photoId = randomUUID();
    const storagePath = `photos/test-${photoId}.jpg`;
    const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const client = await pool.connect();

    try {
      await client.query("begin");
      await client.query("select set_config('app.user_id', $1, true)", [userId]);
      await client.query(
        `insert into public.users (id, handle, display_name, email, password_hash)
         values ($1, $2, $3, $4, $5)`,
        [
          userId,
          `photo-test-${userId}`,
          "Photo Test",
          `photo-test-${userId}@example.com`,
          // bcrypt hash of the fixture password "test-password"
          "$2b$10$JaXCCh4PSkhbRkA8JPF0Gu89A6iJPwelJk4fqAkgEyRfYzN8dBb9i",
        ],
      );
      const guideResult = await client.query<{ id: string }>(
        `insert into public.guides (user_id, title, is_public)
         values ($1, $2, true)
         returning id`,
        [userId, "Photo Test Guide"],
      );
      const placeResult = await client.query<{ id: string }>(
        `insert into public.places (guide_id, name, location)
         values ($1, $2, ST_SetSRID(ST_MakePoint(12.59, 55.68), 4326)::geography)
         returning id`,
        [guideResult.rows[0].id, "Photo Test Place"],
      );
      await client.query(
        `insert into public.photos (id, place_id, storage_path, caption, sort_order)
         values ($1, $2, $3, $4, 0)`,
        [photoId, placeResult.rows[0].id, storagePath, "Test photo"],
      );
      await client.query(
        `insert into storage.objects (path, mime_type, data, byte_size)
         values ($1, $2, $3, $4)`,
        [storagePath, "image/jpeg", bytes, bytes.byteLength],
      );
      await client.query("commit");

      const fresh = createSignedPhotoUrl(photoId, Date.now(), 60);
      const imageResponse = await servePhoto(
        new NextRequest(`http://localhost${fresh.url}`),
        { params: Promise.resolve({ photoId }) },
      );
      expect(imageResponse.status).toBe(200);
      expect(imageResponse.headers.get("content-type")).toBe("image/jpeg");
      expect(Buffer.from(await imageResponse.arrayBuffer())).toEqual(bytes);

      const expired = createSignedPhotoUrl(photoId, Date.now() - 10_000, 5);
      const expiredResponse = await servePhoto(
        new NextRequest(`http://localhost${expired.url}`),
        { params: Promise.resolve({ photoId }) },
      );
      expect(expiredResponse.status).toBe(403);
      expect(expiredResponse.headers.get("x-photo-error")).toBe("expired");

      const refreshResponse = await refreshPhotoUrl(
        new NextRequest(`http://localhost/api/photos/${photoId}/url`),
        { params: Promise.resolve({ photoId }) },
      );
      expect(refreshResponse.status).toBe(200);
      const refreshed = (await refreshResponse.json()) as {
        url: string;
        expiresAt: number;
      };
      expect(refreshed.expiresAt).toBeGreaterThan(Date.now());
      const refreshedUrl = new URL(refreshed.url, "http://localhost");
      expect(
        verifyPhotoSignature(
          photoId,
          refreshedUrl.searchParams.get("expires"),
          refreshedUrl.searchParams.get("signature"),
          Date.now(),
        ).ok,
      ).toBe(true);
    } catch (error) {
      await client.query("rollback").catch(() => {});
      throw error;
    } finally {
      try {
        await client.query("begin");
        await client.query("select set_config('app.user_id', $1, true)", [
          userId,
        ]);
        await client.query("delete from storage.objects where path = $1", [
          storagePath,
        ]);
        await client.query(
          `delete from public.places
           where guide_id in (
             select id from public.guides where user_id = $1
           )`,
          [userId],
        );
        await client.query("delete from public.guides where user_id = $1", [
          userId,
        ]);
        await client.query("delete from public.users where id = $1", [userId]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback").catch(() => {});
        throw error;
      } finally {
        client.release();
        await pool.end();
      }
    }
  });
});
