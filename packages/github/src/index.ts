/**
 * GitHub integration — docs/SYSTEM_DESIGN.md
 * Fetches and normalizes activity. Never modifies the world directly.
 */

import { createLogger } from "@nfc/shared";

const log = createLogger("github");

export interface NormalizedActivity {
  commits: number;
  pullRequestsMerged: number;
  issuesClosed: number;
  releases: number;
  repositoriesTouched: number;
  windowStart: string;
  windowEnd: string;
}

export interface GitHubClientConfig {
  accessToken: string;
}

/** Stub client — real Octokit wiring comes with OAuth. */
export async function fetchNormalizedActivity(
  _config: GitHubClientConfig,
  _since: Date,
): Promise<NormalizedActivity> {
  log.warn("fetchNormalizedActivity stub — returning empty activity");
  const now = new Date().toISOString();
  return {
    commits: 0,
    pullRequestsMerged: 0,
    issuesClosed: 0,
    releases: 0,
    repositoriesTouched: 0,
    windowStart: now,
    windowEnd: now,
  };
}

/**
 * Rough session quality hint from normalized signals.
 * Final scoring belongs to Session Analyzer on the server — opaque to clients.
 */
export function estimateSessionQuality(activity: NormalizedActivity): number {
  const signal =
    activity.commits * 0.15 +
    activity.pullRequestsMerged * 0.35 +
    activity.issuesClosed * 0.2 +
    activity.releases * 0.25 +
    Math.min(activity.repositoriesTouched, 3) * 0.05;

  // Soft cap — spammy raw counts should not dominate
  return Math.min(1, signal / 10);
}
