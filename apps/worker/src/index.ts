/**
 * Background worker — GitHub sync + construction cycles.
 * docs/SYSTEM_DESIGN.md — background jobs must not block gameplay.
 */

import { gameplayConfig } from "@nfc/config";
import { createLogger } from "@nfc/shared";

const log = createLogger("worker");

async function runConstructionCycle() {
  log.info("Construction cycle tick (stub — no pending projects yet)");
}

async function main() {
  const intervalMs = gameplayConfig.construction.cycleIntervalMinutes * 60 * 1000;
  log.info(`Worker started. Construction cycle every ${gameplayConfig.construction.cycleIntervalMinutes}m`);

  // Dev-friendly shorter tick so we can see the loop
  const tickMs = process.env.NODE_ENV === "production" ? intervalMs : 30_000;

  await runConstructionCycle();
  setInterval(() => {
    void runConstructionCycle();
  }, tickMs);
}

main().catch((err) => {
  log.error("Worker failed", err);
  process.exit(1);
});
