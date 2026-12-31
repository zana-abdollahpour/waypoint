import type { QueryResultRow } from "pg";
import { query } from "@/lib/db";

interface StoredPhotoRow extends QueryResultRow {
  id: string;
  mime_type: string;
  data: Buffer;
}

interface PhotoIdRow extends QueryResultRow {
  id: string;
}

export interface StoredPhoto {
  id: string;
  mimeType: string;
  data: Buffer;
}

const PHOTO_FOR_SERVING_SQL = `
  select ph.id, so.mime_type, so.data
  from public.photos ph
  join storage.objects so on so.path = ph.storage_path
  where ph.id = $1
`;

const PHOTO_EXISTS_SQL = `
  select id
  from public.photos
  where id = $1
`;

export async function findPhotoForServing(
  photoId: string,
): Promise<StoredPhoto | null> {
  const rows = await query<StoredPhotoRow>(PHOTO_FOR_SERVING_SQL, [photoId]);
  const row = rows[0];
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    mimeType: row.mime_type,
    data: row.data,
  };
}

export async function photoExists(photoId: string): Promise<boolean> {
  const rows = await query<PhotoIdRow>(PHOTO_EXISTS_SQL, [photoId]);
  return rows.length > 0;
}
