/**
 * Repository sync — GitHub Integration never modifies the world.
 * docs/SYSTEM_DESIGN.md, docs/API.md POST /repositories/sync
 */

import { listUserRepositories } from "@nfc/github";
import { createLogger } from "@nfc/shared";
import {
  findGitHubAccountByPlayerId,
  listRepositories,
  upsertRepositories,
  type RepositoryRow,
} from "../db/repositories.js";
import { decryptOAuthToken } from "../auth/tokens.js";
import { assignRepositoryBuildings } from "./worldService.js";

const log = createLogger("repo-sync");

const inflight = new Set<string>();

export async function getPlayerRepositories(playerId: string): Promise<RepositoryRow[]> {
  return listRepositories(playerId);
}

/**
 * Queues sync and returns immediately from the HTTP handler's perspective
 * by running work asynchronously. Duplicate syncs for the same player are ignored.
 */
export function queueRepositorySync(playerId: string): { queued: boolean; reason?: string } {
  if (inflight.has(playerId)) {
    return { queued: false, reason: "SYNC_ALREADY_RUNNING" };
  }

  inflight.add(playerId);
  void runRepositorySync(playerId)
    .catch((err) => log.error(`Sync failed for ${playerId}`, err))
    .finally(() => inflight.delete(playerId));

  return { queued: true };
}

export async function runRepositorySync(
  playerId: string,
): Promise<{ upserted: number; buildingsCreated: number }> {
  const account = await findGitHubAccountByPlayerId(playerId);
  if (!account?.oauth_reference) {
    throw new Error("GitHub account not connected");
  }

  const accessToken = decryptOAuthToken(account.oauth_reference);
  const repos = await listUserRepositories(accessToken);

  const upserted = await upsertRepositories(
    playerId,
    repos.map((repo) => ({
      githubRepositoryId: repo.id,
      name: repo.name,
      visibility: repo.private ? "private" : "public",
    })),
  );
  const buildingsCreated = await assignRepositoryBuildings(playerId);

  log.info(
    `Synced ${upserted} repositories and created ${buildingsCreated} buildings for player ${playerId}`,
  );
  return { upserted, buildingsCreated };
}
