/**
 * Progression domain — pure logic, no I/O.
 * Source of truth: docs/PROGRESSION.md, docs/GAMEPLAY.md
 *
 * Formula details stay intentionally opaque to players.
 * Exact session scoring will be refined; do not invent client-side XP.
 */

import { gameplayConfig } from "@nfc/config";

export function levelFromXp(xp: number): number {
  const thresholds = gameplayConfig.developerLevelThresholds;
  let level = 1;
  for (let i = 0; i < thresholds.length; i++) {
    const threshold = thresholds[i];
    if (threshold === undefined || xp < threshold) break;
    level = i + 1;
  }
  return level;
}

export function xpProgressInLevel(xp: number): { current: number; next: number; ratio: number } {
  const thresholds = gameplayConfig.developerLevelThresholds;
  const level = levelFromXp(xp);
  const current = thresholds[level - 1] ?? 0;
  const next = thresholds[level] ?? current + 1000;
  const span = Math.max(1, next - current);
  return {
    current,
    next,
    ratio: Math.min(1, Math.max(0, (xp - current) / span)),
  };
}

/**
 * Placeholder session → progression mapping.
 * Real analysis lives in the Session Analyzer service (server/worker).
 * Returns Build Points + XP hints for a quality score in [0, 1].
 */
export function awardFromSessionQuality(qualityScore: number): {
  developerXp: number;
  buildPoints: number;
} {
  const clamped = Math.min(1, Math.max(0, qualityScore));
  // Deliberately simple placeholder — full formula is server-side only
  return {
    developerXp: Math.round(10 + clamped * 40),
    buildPoints: Math.round(5 + clamped * 25),
  };
}

export function applyBuildPoints(
  currentPoints: number,
  requiredPoints: number,
  granted: number,
): { currentPoints: number; completed: boolean } {
  const next = currentPoints + granted;
  if (next >= requiredPoints) {
    return { currentPoints: requiredPoints, completed: true };
  }
  return { currentPoints: next, completed: false };
}
