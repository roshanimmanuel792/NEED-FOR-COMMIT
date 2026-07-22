/**
 * Logout — docs/API.md POST /auth/logout
 *
 * Clears game session authority. Best-effort GitHub token revoke so OAuth
 * access does not linger server-side after sign-out.
 */

import {
  getGitHubOAuthConfig,
  isGitHubOAuthConfigured,
  revokeAccessToken,
} from "@nfc/github";
import { createLogger } from "@nfc/shared";
import {
  clearGitHubOAuthReference,
  findGitHubAccountByPlayerId,
} from "../db/repositories.js";
import { decryptOAuthToken } from "../auth/tokens.js";

const log = createLogger("logout");

export async function logoutPlayer(playerId: string): Promise<{
  loggedOut: boolean;
  githubRevoked: boolean;
}> {
  let githubRevoked = false;
  const account = await findGitHubAccountByPlayerId(playerId);

  if (account?.oauth_reference && isGitHubOAuthConfigured()) {
    try {
      const accessToken = decryptOAuthToken(account.oauth_reference);
      await revokeAccessToken(getGitHubOAuthConfig(), accessToken);
      githubRevoked = true;
    } catch (err) {
      // Still clear local reference — fail open for logout UX
      log.warn(`GitHub revoke failed for ${playerId}`, err);
    }
  }

  if (account) {
    await clearGitHubOAuthReference(playerId);
  }

  log.info(`Logged out player ${playerId} (githubRevoked=${githubRevoked})`);
  return { loggedOut: true, githubRevoked };
}
