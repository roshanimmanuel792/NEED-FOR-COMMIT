/**
 * GitHub OAuth login — docs/API.md Authentication
 * Frontend never accesses privileged GitHub resources directly.
 */

import {
  buildAuthorizeUrl,
  exchangeCodeForToken,
  fetchGitHubUser,
  getGitHubOAuthConfig,
  isGitHubOAuthConfigured,
} from "@nfc/github";
import { createLogger } from "@nfc/shared";
import { upsertPlayerFromGitHub } from "../db/repositories.js";
import { loadOrCreateWorld } from "./worldService.js";
import {
  createOAuthState,
  encryptOAuthToken,
  signSessionToken,
} from "../auth/tokens.js";

const log = createLogger("auth");

/** In-memory OAuth state (dev). Production should use Redis/signed cookies. */
const pendingStates = new Map<string, number>();
const STATE_TTL_MS = 10 * 60 * 1000;

function pruneStates() {
  const now = Date.now();
  for (const [state, createdAt] of pendingStates) {
    if (now - createdAt > STATE_TTL_MS) pendingStates.delete(state);
  }
}

export function githubOAuthStatus() {
  return {
    configured: isGitHubOAuthConfigured(),
    callbackUrl: process.env.GITHUB_CALLBACK_URL ?? null,
  };
}

export function beginGitHubLogin(): { url: string; state: string } {
  const config = getGitHubOAuthConfig();
  pruneStates();
  const state = createOAuthState();
  pendingStates.set(state, Date.now());
  const url = buildAuthorizeUrl(config, state);
  return { url, state };
}

export async function completeGitHubLogin(input: {
  code: string;
  state: string;
}): Promise<{ token: string; playerId: string; username: string; created: boolean }> {
  pruneStates();
  const createdAt = pendingStates.get(input.state);
  if (!createdAt || Date.now() - createdAt > STATE_TTL_MS) {
    throw new Error("Invalid or expired OAuth state");
  }
  pendingStates.delete(input.state);

  const config = getGitHubOAuthConfig();
  const accessToken = await exchangeCodeForToken(config, input.code);
  const profile = await fetchGitHubUser(accessToken);

  const { player, created } = await upsertPlayerFromGitHub({
    username: profile.login,
    displayName: profile.name ?? profile.login,
    avatarUrl: profile.avatarUrl,
    githubUserId: profile.id,
    encryptedOAuthReference: encryptOAuthToken(accessToken),
  });

  // World identity is created once on first authenticated login
  await loadOrCreateWorld(player.id);

  const token = await signSessionToken({
    playerId: player.id,
    username: player.username,
  });

  log.info(`GitHub login for ${player.username} (created=${created})`);

  return {
    token,
    playerId: player.id,
    username: player.username,
    created,
  };
}

export function getClientRedirectBase(): string {
  return process.env.CLIENT_URL ?? "http://localhost:5173";
}
