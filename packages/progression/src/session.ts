/**
 * Opaque session scoring helpers — docs/PROGRESSION.md
 * Formula stays server-side; clients only see level + XP bar.
 */

import type { NormalizedActivity } from "@nfc/github";
import { estimateSessionQuality } from "@nfc/github";
import { awardFromSessionQuality, levelFromXp } from "./awards.js";

export interface AnalyzedSession {
  qualityScore: number;
  developerXp: number;
  buildPoints: number;
  activity: NormalizedActivity;
  empty: boolean;
}

/**
 * Analyze one coding session window.
 * Empty / near-zero activity awards nothing (anti-spam / no fake progress).
 */
export function analyzeActivitySession(activity: NormalizedActivity): AnalyzedSession {
  const signalTotal =
    activity.commits +
    activity.pullRequestsMerged +
    activity.issuesClosed +
    activity.releases +
    activity.repositoriesTouched +
    activity.eventCount;

  if (signalTotal <= 0) {
    return {
      qualityScore: 0,
      developerXp: 0,
      buildPoints: 0,
      activity,
      empty: true,
    };
  }

  const qualityScore = estimateSessionQuality(activity);
  const award = awardFromSessionQuality(qualityScore);

  return {
    qualityScore,
    developerXp: award.developerXp,
    buildPoints: award.buildPoints,
    activity,
    empty: false,
  };
}

export function nextLevelAfterAward(currentXp: number, gainedXp: number): number {
  return levelFromXp(currentXp + gainedXp);
}
