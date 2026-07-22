/**
 * Progression domain — pure logic, no I/O.
 * Source of truth: docs/PROGRESSION.md, docs/GAMEPLAY.md
 */

export {
  applyBuildPoints,
  awardFromSessionQuality,
  levelFromXp,
  xpProgressInLevel,
} from "./awards.js";

export { analyzeActivitySession, nextLevelAfterAward } from "./session.js";
export type { AnalyzedSession } from "./session.js";
