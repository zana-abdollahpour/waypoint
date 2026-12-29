import { z } from "zod";
import type { BoundingBox } from "@/types/place";

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

interface NearbyQuery {
  lat: number;
  lng: number;
  radiusMeters: number;
}

function searchParamsToRecord(
  searchParams: URLSearchParams,
): Record<string, string | string[]> {
  const record: Record<string, string | string[]> = {};
  for (const [key, value] of searchParams) {
    const existing = record[key];
    if (existing === undefined) {
      record[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      record[key] = [existing, value];
    }
  }
  return record;
}

const finiteNumber = z.preprocess(
  (value) => {
    if (typeof value !== "string" || value.trim() === "") {
      return Number.NaN;
    }
    return Number(value);
  },
  z.number({ error: "must be a finite number" }).refine(Number.isFinite, {
    message: "must be a finite number",
  }),
);

const latitude = finiteNumber.refine((value) => value >= -90 && value <= 90, {
  message: "must be between -90 and 90",
});

const longitude = finiteNumber.refine((value) => value >= -180 && value <= 180, {
  message: "must be between -180 and 180",
});

const nearbyQuerySchema = z.object({
  lat: latitude,
  lng: longitude,
  radiusMeters: finiteNumber.refine((value) => value > 0, {
    message: "must be greater than 0",
  }),
});

const boundsQuerySchema = z
  .object({
    west: longitude,
    south: latitude,
    east: longitude,
    north: latitude,
  })
  .refine((bounds) => bounds.south <= bounds.north, {
    message: "south must be less than or equal to north",
    path: ["south"],
  })
  .refine((bounds) => bounds.west <= bounds.east, {
    message: "west must be less than or equal to east",
    path: ["west"],
  });

function formatIssues(error: z.ZodError): string {
  const firstIssue = error.issues[0];
  if (!firstIssue) {
    return "Invalid query parameters";
  }
  const path = firstIssue.path.join(".");
  return path ? `${path} ${firstIssue.message}` : firstIssue.message;
}

function parseWithSchema<T>(
  schema: z.ZodType<T>,
  searchParams: URLSearchParams,
): ValidationResult<T> {
  const result = schema.safeParse(searchParamsToRecord(searchParams));
  if (!result.success) {
    return { ok: false, error: formatIssues(result.error) };
  }
  return { ok: true, value: result.data };
}

export function parseNearbyQuery(
  searchParams: URLSearchParams,
): ValidationResult<NearbyQuery> {
  return parseWithSchema(nearbyQuerySchema, searchParams);
}

export function parseBoundsQuery(
  searchParams: URLSearchParams,
): ValidationResult<BoundingBox> {
  return parseWithSchema(boundsQuerySchema, searchParams);
}
