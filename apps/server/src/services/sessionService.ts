/**
 * Session Analyzer — docs/PROGRESSION.md, docs/SYSTEM_DESIGN.md
 *
 * GitHub activity → session quality → Developer XP + Build Points
 * Does not modify the world directly (Construction Engine owns that).
 */

import { fetchNormalizedActivity } from "@nfc/github";
import { analyzeActivitySession } from "@nfc/progression";
import { createLogger } from "@nfc/shared";
import { decryptOAuthToken } from "../auth/tokens.js";
import {
  findGitHubAccountByPlayerId,
  getLatestSession,
  hasProcessedSessionOnDay,
  listConnectedGitHubAccounts,
  recordSessionAndAward,
  type ProgressRow,
  type SessionRow,
} from "../db/repositories.js";

const log = createLogger("session-analyzer");

const inflight = new Set<string>();

/**
 * Anti-spam: after an empty result, don't re-poll GitHub for this player
 * for a cooldown window. Repeated "analyze now" clicks stay cheap.
 */
const emptyUntil = new Map<string, number>();
const EMPTY_COOLDOWN_MS = 10 * 60 * 1000;

export interface SessionProcessResult {
  status: "awarded" | "empty" | "already_processed" | "no_github";
  session?: SessionRow;
  progress?: ProgressRow;
  qualityScore?: number;
  developerXp?: number;
  buildPoints?: number;
}

function defaultSince(latest: SessionRow | null): Date {
  if (latest?.end_time) {
    return new Date(latest.end_time);
  }
  // First analysis looks back 7 days of public events
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 7);
  return since;
}

export async function processPlayerSession(
  playerId: string,
  options?: { force?: boolean },
): Promise<SessionProcessResult> {
  const account = await findGitHubAccountByPlayerId(playerId);
  if (!account?.oauth_reference) {
    return { status: "no_github" };
  }

  const now = new Date();
  if (!options?.force && (await hasProcessedSessionOnDay(playerId, now))) {
    return { status: "already_processed" };
  }

  const cooldown = emptyUntil.get(playerId);
  if (!options?.force && cooldown && cooldown > Date.now()) {
    return { status: "empty", qualityScore: 0, developerXp: 0, buildPoints: 0 };
  }

  const latest = await getLatestSession(playerId);
  const since = defaultSince(latest);
  const accessToken = decryptOAuthToken(account.oauth_reference);
  const activity = await fetchNormalizedActivity({ accessToken }, since);
  const analyzed = analyzeActivitySession(activity);

  if (analyzed.empty) {
    log.info(`No meaningful activity for ${playerId} since ${since.toISOString()}`);
    emptyUntil.set(playerId, Date.now() + EMPTY_COOLDOWN_MS);
    return { status: "empty", qualityScore: 0, developerXp: 0, buildPoints: 0 };
  }
  emptyUntil.delete(playerId);

  const recorded = await recordSessionAndAward({
    playerId,
    startTime: new Date(analyzed.activity.windowStart),
    endTime: new Date(analyzed.activity.windowEnd),
    qualityScore: analyzed.qualityScore,
    developerXp: analyzed.developerXp,
    buildPoints: analyzed.buildPoints,
  });

  if (!recorded) {
    return { status: "already_processed" };
  }

  const { session, progress } = recorded;

  log.info(
    `Session awarded for ${playerId}: XP+${analyzed.developerXp} BP+${analyzed.buildPoints} q=${analyzed.qualityScore.toFixed(2)}`,
  );

  return {
    status: "awarded",
    session,
    progress,
    qualityScore: analyzed.qualityScore,
    developerXp: analyzed.developerXp,
    buildPoints: analyzed.buildPoints,
  };
}

export function queuePlayerSessionAnalysis(
  playerId: string,
): { queued: boolean; reason?: string } {
  if (inflight.has(playerId)) {
    return { queued: false, reason: "ANALYSIS_ALREADY_RUNNING" };
  }
  inflight.add(playerId);
  void processPlayerSession(playerId)
    .catch((err) => log.error(`Session analysis failed for ${playerId}`, err))
    .finally(() => inflight.delete(playerId));
  return { queued: true };
}

/** Worker entry — processes all connected GitHub accounts. */
export async function processAllConnectedSessions(): Promise<{
  processed: number;
  awarded: number;
  skipped: number;
}> {
  const accounts = await listConnectedGitHubAccounts();
  let awarded = 0;
  let skipped = 0;

  for (const account of accounts) {
    try {
      const result = await processPlayerSession(account.player_id);
      if (result.status === "awarded") awarded += 1;
      else skipped += 1;
    } catch (err) {
      skipped += 1;
      log.error(`Failed session job for ${account.player_id}`, err);
    }
  }

  return { processed: accounts.length, awarded, skipped };
}
