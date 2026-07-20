/**
 * Applies SQL migrations in order. Atomic per migration.
 * docs/DATABASE.md — incremental, versioned migrations only.
 */

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPool, closePool, getPool } from "./index.js";
import { createLogger, loadEnv } from "@nfc/shared";

loadEnv();

const log = createLogger("migrate");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, "../migrations");

async function migrate() {
  createPool();
  const pool = getPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const version = file.replace(/\.sql$/, "");
    const existing = await pool.query<{ version: string }>(
      "SELECT version FROM schema_migrations WHERE version = $1",
      [version],
    );
    if ((existing.rowCount ?? 0) > 0) {
      log.info(`Skip ${version} (already applied)`);
      continue;
    }

    const sql = await readFile(path.join(migrationsDir, file), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (version) VALUES ($1)",
        [version],
      );
      await client.query("COMMIT");
      log.info(`Applied ${version}`);
    } catch (err) {
      await client.query("ROLLBACK");
      log.error(`Failed ${version}`, err);
      throw err;
    } finally {
      client.release();
    }
  }

  log.info("Migrations complete");
  await closePool();
}

migrate().catch((err) => {
  console.error(err);
  process.exit(1);
});
