function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function parseDatabaseUrl(raw: string): string {
  try {
    const url = new URL(raw);
    if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
      throw new Error("Unsupported protocol");
    }
  } catch {
    throw new Error("DATABASE_URL must be a valid postgres:// or postgresql:// URL");
  }
  return raw;
}

export const env = Object.freeze({
  databaseUrl: parseDatabaseUrl(requireEnv("DATABASE_URL")),
});
