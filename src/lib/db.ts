import { Pool, type QueryResultRow } from "pg";
import { env } from "@/lib/env";

const globalForDb = globalThis as typeof globalThis & {
  waypointPool?: Pool;
};

function getPool(): Pool {
  const existing = globalForDb.waypointPool;
  if (existing) {
    return existing;
  }

  const pool = new Pool({ connectionString: env.databaseUrl });
  if (process.env.NODE_ENV !== "production") {
    globalForDb.waypointPool = pool;
  }
  return pool;
}

export async function query<T extends QueryResultRow>(
  text: string,
  params: readonly unknown[] = [],
): Promise<T[]> {
  const result = await getPool().query<T>(text, [...params]);
  return result.rows;
}
