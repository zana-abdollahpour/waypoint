import { z } from "zod";

const databaseUrlSchema = z
  .string()
  .min(1, "DATABASE_URL is required")
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "postgres:" || url.protocol === "postgresql:";
    } catch {
      return false;
    }
  }, "DATABASE_URL must be a valid postgres:// or postgresql:// URL");

const DEFAULT_PHOTO_SIGNING_SECRET =
  "waypoint-local-development-photo-signing-secret";

const envSchema = z.object({
  DATABASE_URL: databaseUrlSchema,
  PHOTO_SIGNING_SECRET: z
    .string()
    .min(32, "PHOTO_SIGNING_SECRET must be at least 32 characters")
    .default(DEFAULT_PHOTO_SIGNING_SECRET),
  PHOTO_URL_TTL_SECONDS: z.coerce
    .number()
    .int("PHOTO_URL_TTL_SECONDS must be an integer")
    .min(1, "PHOTO_URL_TTL_SECONDS must be at least 1")
    .max(86400, "PHOTO_URL_TTL_SECONDS must be at most 86400")
    .default(300),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const messages = parsedEnv.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${messages}`);
}

export const env = Object.freeze({
  databaseUrl: parsedEnv.data.DATABASE_URL,
  photoSigningSecret: parsedEnv.data.PHOTO_SIGNING_SECRET,
  photoUrlTtlSeconds: parsedEnv.data.PHOTO_URL_TTL_SECONDS,
});
