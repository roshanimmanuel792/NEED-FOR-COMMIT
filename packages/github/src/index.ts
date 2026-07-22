/**
 * GitHub integration — docs/SYSTEM_DESIGN.md, docs/API.md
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
  /** Total GitHub events in the window (anti-empty check; not shown to players) */
  eventCount: number;
  windowStart: string;
  windowEnd: string;
}

export interface GitHubClientConfig {
  accessToken: string;
}

export interface GitHubOAuthConfig {
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
}

export interface GitHubUserProfile {
  id: number;
  login: string;
  name: string | null;
  avatarUrl: string;
}

export interface GitHubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  private: boolean;
  updatedAt: string;
}

export function isGitHubOAuthConfigured(env = process.env): boolean {
  return Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET && env.GITHUB_CALLBACK_URL);
}

export function getGitHubOAuthConfig(env = process.env): GitHubOAuthConfig {
  const clientId = env.GITHUB_CLIENT_ID;
  const clientSecret = env.GITHUB_CLIENT_SECRET;
  const callbackUrl = env.GITHUB_CALLBACK_URL;
  if (!clientId || !clientSecret || !callbackUrl) {
    throw new Error("GitHub OAuth is not configured");
  }
  return { clientId, clientSecret, callbackUrl };
}

/** Authorization URL — scopes keep private repo metadata optional via read:user + repo (public+private metadata). */
export function buildAuthorizeUrl(config: GitHubOAuthConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.callbackUrl,
    scope: "read:user user:email public_repo",
    state,
    allow_signup: "true",
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export async function exchangeCodeForToken(
  config: GitHubOAuthConfig,
  code: string,
): Promise<string> {
  const res = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      redirect_uri: config.callbackUrl,
    }),
  });

  if (!res.ok) {
    throw new Error(`GitHub token exchange failed (${res.status})`);
  }

  const body = (await res.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!body.access_token) {
    throw new Error(body.error_description ?? body.error ?? "GitHub token missing");
  }

  return body.access_token;
}

/** Revoke an OAuth access token (best-effort on sign-out). */
export async function revokeAccessToken(
  config: GitHubOAuthConfig,
  accessToken: string,
): Promise<void> {
  const basic = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString(
    "base64",
  );
  const res = await fetch(
    `https://api.github.com/applications/${config.clientId}/token`,
    {
      method: "DELETE",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/json",
        "User-Agent": "need-for-commits",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({ access_token: accessToken }),
    },
  );

  // 204 = revoked, 404 = already gone — both fine for logout
  if (!res.ok && res.status !== 404) {
    throw new Error(`GitHub token revoke failed (${res.status})`);
  }
}

async function githubJson<T>(accessToken: string, path: string): Promise<T> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${accessToken}`,
      "User-Agent": "need-for-commits",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub API ${path} failed (${res.status}): ${text}`);
  }

  return (await res.json()) as T;
}

export async function fetchGitHubUser(accessToken: string): Promise<GitHubUserProfile> {
  const user = await githubJson<{
    id: number;
    login: string;
    name: string | null;
    avatar_url: string;
  }>(accessToken, "/user");

  return {
    id: user.id,
    login: user.login,
    name: user.name,
    avatarUrl: user.avatar_url,
  };
}

/** Lists repos the token can see. Privacy: private names stay server-side until player opts in later. */
export async function listUserRepositories(
  accessToken: string,
  options?: { perPage?: number; maxPages?: number },
): Promise<GitHubRepoSummary[]> {
  const perPage = options?.perPage ?? 50;
  const maxPages = options?.maxPages ?? 4;
  const repos: GitHubRepoSummary[] = [];

  for (let page = 1; page <= maxPages; page++) {
    const batch = await githubJson<
      Array<{
        id: number;
        name: string;
        full_name: string;
        private: boolean;
        updated_at: string;
      }>
    >(
      accessToken,
      `/user/repos?affiliation=owner&sort=updated&per_page=${perPage}&page=${page}`,
    );

    if (batch.length === 0) break;

    for (const repo of batch) {
      repos.push({
        id: repo.id,
        name: repo.name,
        fullName: repo.full_name,
        private: repo.private,
        updatedAt: repo.updated_at,
      });
    }

    if (batch.length < perPage) break;
  }

  return repos;
}

/**
 * Collects coarse activity signals for Session Analyzer input.
 * Not the final progression formula — opaque scoring stays server-side.
 */
export async function fetchNormalizedActivity(
  config: GitHubClientConfig,
  since: Date,
): Promise<NormalizedActivity> {
  const sinceIso = since.toISOString();
  const user = await fetchGitHubUser(config.accessToken);

  const events = await githubJson<
    Array<{
      type: string;
      created_at: string;
      repo?: { name: string };
      payload?: Record<string, unknown>;
    }>
  >(config.accessToken, `/users/${user.login}/events?per_page=100`);

  const relevant = events.filter((e) => new Date(e.created_at) >= since);
  const repos = new Set<string>();

  let commits = 0;
  let pullRequestsMerged = 0;
  let issuesClosed = 0;
  let releases = 0;

  for (const event of relevant) {
    if (event.repo?.name) repos.add(event.repo.name);

    switch (event.type) {
      case "PushEvent": {
        const size = Number(event.payload?.["size"] ?? 0);
        commits += Number.isFinite(size) ? size : 1;
        break;
      }
      case "PullRequestEvent": {
        if (event.payload?.["action"] === "closed" && event.payload?.["pull_request"]) {
          const pr = event.payload["pull_request"] as { merged?: boolean };
          if (pr.merged) pullRequestsMerged += 1;
        }
        break;
      }
      case "IssuesEvent": {
        if (event.payload?.["action"] === "closed") issuesClosed += 1;
        break;
      }
      case "ReleaseEvent":
        releases += 1;
        break;
      default:
        break;
    }
  }

  log.info(`Normalized activity for ${user.login}: ${relevant.length} events`);

  return {
    commits,
    pullRequestsMerged,
    issuesClosed,
    releases,
    repositoriesTouched: repos.size,
    eventCount: relevant.length,
    windowStart: sinceIso,
    windowEnd: new Date().toISOString(),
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
    Math.min(activity.repositoriesTouched, 3) * 0.05 +
    // Small weight for general activity so non-push days still register
    Math.min(activity.eventCount, 20) * 0.02;

  return Math.min(1, signal / 10);
}
