/**
 * Database package — docs/DATABASE.md, docs/SAVE_SYSTEM.md
 * Owns the pool + migrations. Repositories live in the server app.
 */

import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { createLogger } from "@nfc/shared";

const log = createLogger("db");

let pool: Pool | null = null;

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is required");
  }
  return url;
}

export function createPool(connectionString = getDatabaseUrl()): Pool {
  if (pool) return pool;
  pool = new Pool({ connectionString });
  pool.on("error", (err) => {
    log.error("Unexpected pool error", err);
  });
  return pool;
}

export function getPool(): Pool {
  if (!pool) {
    return createPool();
  }
  return pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (!pool) return;
  await pool.end();
  pool = null;
}

export type { Pool, PoolClient, QueryResult };
