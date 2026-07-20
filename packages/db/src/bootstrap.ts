/**
 * One-shot bootstrap: create role + database for local Phase 2.
 * Uses ADMIN_DATABASE_URL (defaults to postgres superuser on localhost).
 *
 * Usage:
 *   set ADMIN_DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/postgres
 *   pnpm --filter @nfc/db exec tsx src/bootstrap.ts
 */

import pg from "pg";
import { createLogger, loadEnv } from "@nfc/shared";

loadEnv();

const log = createLogger("bootstrap");

const adminUrl =
  process.env.ADMIN_DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5432/postgres";

const appUser = "nfc";
const appPassword = "nfc";
const appDb = "need_for_commits";

async function main() {
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  log.info("Connected as admin");

  const role = await client.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [appUser]);
  if ((role.rowCount ?? 0) === 0) {
    await client.query(`CREATE ROLE ${appUser} LOGIN PASSWORD '${appPassword}'`);
    log.info(`Created role ${appUser}`);
  } else {
    await client.query(`ALTER ROLE ${appUser} WITH LOGIN PASSWORD '${appPassword}'`);
    log.info(`Updated role ${appUser} password`);
  }

  const db = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [appDb]);
  if ((db.rowCount ?? 0) === 0) {
    await client.query(`CREATE DATABASE ${appDb} OWNER ${appUser}`);
    log.info(`Created database ${appDb}`);
  } else {
    log.info(`Database ${appDb} already exists`);
  }

  await client.query(`GRANT ALL PRIVILEGES ON DATABASE ${appDb} TO ${appUser}`);
  await client.end();

  const appClient = new pg.Client({
    connectionString: `postgresql://${appUser}:${appPassword}@localhost:5432/${appDb}`,
  });
  await appClient.connect();
  await appClient.query("CREATE EXTENSION IF NOT EXISTS pgcrypto");
  await appClient.query(`GRANT ALL ON SCHEMA public TO ${appUser}`);
  await appClient.end();

  log.info("Bootstrap complete. DATABASE_URL=postgresql://nfc:nfc@localhost:5432/need_for_commits");
}

main().catch((err) => {
  log.error("Bootstrap failed — set ADMIN_DATABASE_URL to your postgres superuser URL", err);
  process.exit(1);
});
