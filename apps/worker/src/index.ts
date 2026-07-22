/**
 * Background worker — GitHub session analysis + construction cycles.
 * docs/SYSTEM_DESIGN.md — background jobs must not block gameplay.
 */

import { gameplayConfig } from "@nfc/config";
import { createLogger, loadEnv } from "@nfc/shared";

loadEnv();

const log = createLogger("worker");

const apiBase = process.env.API_INTERNAL_URL ?? "http://localhost:3000";
const jobSecret = process.env.INTERNAL_JOB_SECRET ?? "nfc-dev-job-secret";

async function runSessionAnalysisJob() {
  try {
    const res = await fetch(`${apiBase}/api/v1/internal/sessions/run`, {
      method: "GET",
      headers: { "x-job-secret": jobSecret },
    });
    const body = (await res.json()) as {
      success: boolean;
      data?: { processed: number; awarded: number; skipped: number };
      error?: { message: string };
    };
    if (!body.success) {
      log.warn("Session job failed", body.error?.message);
      return;
    }
    log.info(
      `Session job: processed=${body.data?.processed} awarded=${body.data?.awarded} skipped=${body.data?.skipped}`,
    );
  } catch (err) {
    log.warn("Session job unreachable (is the API running?)", err);
  }
}

async function runConstructionCycle() {
  try {
    const res = await fetch(`${apiBase}/api/v1/internal/construction/run`, {
      method: "GET",
      headers: { "x-job-secret": jobSecret },
    });
    const body = (await res.json()) as {
      success: boolean;
      data?: { worlds: number; spent: number; completed: number };
      error?: { message: string };
    };
    if (!body.success) {
      log.warn("Construction job failed", body.error?.message);
      return;
    }
    log.info(
      `Construction cycle: worlds=${body.data?.worlds} spent=${body.data?.spent} completed=${body.data?.completed}`,
    );
  } catch (err) {
    log.warn("Construction job unreachable (is the API running?)", err);
  }
}

async function main() {
  const constructionMs =
    process.env.NODE_ENV === "production"
      ? gameplayConfig.construction.cycleIntervalMinutes * 60 * 1000
      : 60_000;

  const sessionMs =
    process.env.NODE_ENV === "production" ? 60 * 60 * 1000 : 5 * 60 * 1000;

  log.info(
    `Worker started. Sessions every ${sessionMs / 60000}m, construction every ${constructionMs / 60000}m`,
  );

  await runSessionAnalysisJob();
  await runConstructionCycle();

  setInterval(() => {
    void runSessionAnalysisJob();
  }, sessionMs);

  setInterval(() => {
    void runConstructionCycle();
  }, constructionMs);
}

main().catch((err) => {
  log.error("Worker failed", err);
  process.exit(1);
});
