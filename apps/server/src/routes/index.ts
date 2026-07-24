import type { FastifyInstance, FastifyReply } from "fastify";
import { isGitHubOAuthConfigured } from "@nfc/github";
import { levelFromXp, xpProgressInLevel } from "@nfc/progression";
import { resolveAuth, requireAuth } from "../auth/resolveAuth.js";
import {
  findGitHubAccountByPlayerId,
  findPlayerById,
  getSessionById,
  listSessions,
} from "../db/repositories.js";
import {
  beginGitHubLogin,
  completeGitHubLogin,
  getClientRedirectBase,
  githubOAuthStatus,
} from "../services/authService.js";
import { logoutPlayer } from "../services/logoutService.js";
import {
  getConstructionView,
  runAllConstructionCycles,
  runConstructionCycleForPlayer,
  ensureGrowthBudget,
} from "../services/constructionService.js";
import {
  createWorldInvite,
  getActiveWorlds,
  getWorldSnapshotForVisitor,
  joinWorldByInvite,
} from "../services/multiplayerService.js";
import {
  getPlayerRepositories,
  queueRepositorySync,
} from "../services/syncService.js";
import {
  processAllConnectedSessions,
  processPlayerSession,
  queuePlayerSessionAnalysis,
} from "../services/sessionService.js";
import {
  loadOrCreateWorld,
  loadProgression,
} from "../services/worldService.js";

function sendError(
  reply: FastifyReply,
  status: number,
  code: string,
  message: string,
) {
  return reply.code(status).send({
    success: false,
    error: { code, message },
  });
}

export async function registerRoutes(app: FastifyInstance) {
  app.get("/api/v1/health", async () => ({
    success: true,
    data: {
      status: "ok",
      service: "need-for-commits",
      persistence: "postgres",
      githubOAuth: isGitHubOAuthConfigured(),
    },
  }));

  app.get("/api/v1/version", async () => ({
    success: true,
    data: { version: "0.1.0", api: "v1" },
  }));

  app.get("/api/v1/auth/status", async () => ({
    success: true,
    data: githubOAuthStatus(),
  }));

  app.get("/api/v1/auth/github", async (_req, reply) => {
    if (!isGitHubOAuthConfigured()) {
      return sendError(
        reply,
        501,
        "GITHUB_OAUTH_NOT_CONFIGURED",
        "Set GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, and GITHUB_CALLBACK_URL in .env",
      );
    }

    try {
      const { url } = beginGitHubLogin();
      return reply.redirect(url);
    } catch (err) {
      const message = err instanceof Error ? err.message : "OAuth start failed";
      return sendError(reply, 500, "GITHUB_OAUTH_FAILED", message);
    }
  });

  app.get("/api/v1/auth/github/callback", async (req, reply) => {
    const query = req.query as { code?: string; state?: string; error?: string };
    const clientBase = getClientRedirectBase();

    if (query.error) {
      return reply.redirect(
        `${clientBase}/?authError=${encodeURIComponent(query.error)}`,
      );
    }

    if (!query.code || !query.state) {
      return reply.redirect(
        `${clientBase}/?authError=${encodeURIComponent("missing_code_or_state")}`,
      );
    }

    try {
      const session = await completeGitHubLogin({
        code: query.code,
        state: query.state,
      });
      // Fire-and-forget: repos + session analysis
      queueRepositorySync(session.playerId);
      queuePlayerSessionAnalysis(session.playerId);
      return reply.redirect(
        `${clientBase}/?token=${encodeURIComponent(session.token)}`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "callback_failed";
      return reply.redirect(
        `${clientBase}/?authError=${encodeURIComponent(message)}`,
      );
    }
  });

  app.post("/api/v1/auth/logout", async (req) => {
    const auth = await resolveAuth(req);
    if (!auth.isDemo) {
      const result = await logoutPlayer(auth.playerId);
      return { success: true, data: result };
    }
    return { success: true, data: { loggedOut: true, githubRevoked: false } };
  });

  app.get("/api/v1/me", async (req, reply) => {
    const auth = await resolveAuth(req);
    try {
      const progress = await loadProgression(auth.playerId);
      const player = await findPlayerById(auth.playerId);
      if (!player) {
        return sendError(reply, 404, "PLAYER_NOT_FOUND", "Player not found.");
      }
      const github = await findGitHubAccountByPlayerId(auth.playerId);

      return {
        success: true,
        data: {
          id: player.id,
          username: player.username,
          displayName: player.display_name,
          avatarUrl: player.avatar_url,
          developerLevel: progress.developer_level,
          githubConnected: Boolean(github?.oauth_reference),
          isDemo: auth.isDemo,
        },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load profile";
      return sendError(reply, 500, "PLAYER_NOT_FOUND", message);
    }
  });

  app.get("/api/v1/progression", async (req) => {
    const auth = await resolveAuth(req);
    const progress = await loadProgression(auth.playerId);
    const xp = progress.developer_xp;
    const level = levelFromXp(xp);
    return {
      success: true,
      data: {
        xp,
        level,
        progress: xpProgressInLevel(xp),
        buildPoints: progress.build_points,
        lifetimeSessions: progress.lifetime_sessions,
      },
    };
  });

  app.get("/api/v1/world", async (req, reply) => {
    const auth = await resolveAuth(req);
    try {
      const world = await loadOrCreateWorld(auth.playerId);
      return { success: true, data: world };
    } catch (err) {
      const message = err instanceof Error ? err.message : "World load failed";
      return sendError(reply, 500, "WORLD_NOT_FOUND", message);
    }
  });

  app.get("/api/v1/world/summary", async (req) => {
    const auth = await resolveAuth(req);
    const world = await loadOrCreateWorld(auth.playerId);
    const progress = await loadProgression(auth.playerId);
    return {
      success: true,
      data: {
        worldSeed: world.worldSeed,
        developerLevel: progress.developer_level,
        districtCount: world.unlockedDistricts.length,
        buildingCount: world.buildingCount,
        currentVersion: world.currentVersion,
      },
    };
  });

  app.get("/api/v1/construction", async (req) => {
    const auth = await resolveAuth(req);
    const view = await getConstructionView(auth.playerId);
    return {
      success: true,
      data: {
        buildPoints: view.buildPoints,
        worldVersion: view.worldVersion,
        projects: view.projects.map((p) => ({
          id: p.id,
          projectType: p.project_type,
          targetEntity: p.target_entity,
          requiredPoints: p.required_points,
          currentPoints: p.current_points,
          status: p.status,
          progressRatio:
            p.required_points > 0 ? p.current_points / p.required_points : 0,
        })),
      },
    };
  });

  /** Runs one construction cycle for the current player (dev / manual discover). */
  app.post("/api/v1/construction/cycle", async (req, reply) => {
    try {
      const auth = await requireAuth(req);
      const result = await runConstructionCycleForPlayer(auth.playerId, {
        seedBudget: true,
      });
      return { success: true, data: result };
    } catch (err) {
      return handleAuthError(reply, err);
    }
  });

  /**
   * Demo / discover cycle — tops up BP when the bank is empty so
   * "Run cycle" always has a chance to finish a building upgrade.
   */
  app.post("/api/v1/construction/cycle/demo", async (req) => {
    const auth = await resolveAuth(req);
    const result = await runConstructionCycleForPlayer(auth.playerId, {
      demo: auth.isDemo,
      seedBudget: true,
    });
    return { success: true, data: result };
  });

  /** Explicit demo growth seed — grants BP without running a cycle. */
  app.post("/api/v1/construction/demo-grant", async (req) => {
    const auth = await resolveAuth(req);
    const result = await ensureGrowthBudget(auth.playerId, {
      demo: auth.isDemo,
      welcome: !auth.isDemo,
    });
    return { success: true, data: result };
  });

  app.get("/api/v1/repositories", async (req, reply) => {
    try {
      const auth = await requireAuth(req);
      const repos = await getPlayerRepositories(auth.playerId);
      return {
        success: true,
        data: {
          repositories: repos.map((r) => ({
            id: r.id,
            name: r.visibility === "private" ? "Private repository" : r.name,
            visibility: r.visibility,
            createdAt: r.created_at,
          })),
        },
      };
    } catch (err) {
      return handleAuthError(reply, err);
    }
  });

  app.post("/api/v1/repositories/sync", async (req, reply) => {
    try {
      const auth = await requireAuth(req);
      const result = queueRepositorySync(auth.playerId);
      queuePlayerSessionAnalysis(auth.playerId);
      return {
        success: true,
        data: result,
      };
    } catch (err) {
      return handleAuthError(reply, err);
    }
  });

  app.get("/api/v1/sessions", async (req, reply) => {
    try {
      const auth = await requireAuth(req);
      const sessions = await listSessions(auth.playerId);
      return {
        success: true,
        data: {
          sessions: sessions.map((s) => ({
            id: s.id,
            startTime: s.start_time,
            endTime: s.end_time,
            qualityScore: s.quality_score,
            processedAt: s.processed_at,
          })),
        },
      };
    } catch (err) {
      return handleAuthError(reply, err);
    }
  });

  app.get("/api/v1/sessions/:id", async (req, reply) => {
    try {
      const auth = await requireAuth(req);
      const { id } = req.params as { id: string };
      const session = await getSessionById(auth.playerId, id);
      if (!session) {
        return sendError(reply, 404, "SESSION_NOT_FOUND", "Session not found.");
      }
      return {
        success: true,
        data: {
          id: session.id,
          startTime: session.start_time,
          endTime: session.end_time,
          qualityScore: session.quality_score,
          processedAt: session.processed_at,
        },
      };
    } catch (err) {
      return handleAuthError(reply, err);
    }
  });

  /** Queues analysis for the current player (returns immediately). */
  app.post("/api/v1/sessions/analyze", async (req, reply) => {
    try {
      const auth = await requireAuth(req);
      const result = queuePlayerSessionAnalysis(auth.playerId);
      return { success: true, data: result };
    } catch (err) {
      return handleAuthError(reply, err);
    }
  });

  /**
   * Runs analysis now and returns the award summary.
   * Useful for local testing after GitHub login.
   */
  app.post("/api/v1/sessions/analyze/now", async (req, reply) => {
    try {
      const auth = await requireAuth(req);
      const result = await processPlayerSession(auth.playerId);
      return { success: true, data: result };
    } catch (err) {
      return handleAuthError(reply, err);
    }
  });

  /** Worker / cron entry — protected by INTERNAL_JOB_SECRET */
  app.get("/api/v1/internal/sessions/run", async (req, reply) => {
    const expected = process.env.INTERNAL_JOB_SECRET ?? "nfc-dev-job-secret";
    const provided = req.headers["x-job-secret"];
    if (provided !== expected) {
      return sendError(reply, 401, "UNAUTHORIZED", "Invalid job secret.");
    }
    const summary = await processAllConnectedSessions();
    return { success: true, data: summary };
  });

  app.post("/api/v1/internal/sessions/run", async (req, reply) => {
    const expected = process.env.INTERNAL_JOB_SECRET ?? "nfc-dev-job-secret";
    const provided = req.headers["x-job-secret"];
    if (provided !== expected) {
      return sendError(reply, 401, "UNAUTHORIZED", "Invalid job secret.");
    }
    const summary = await processAllConnectedSessions();
    return { success: true, data: summary };
  });

  app.get("/api/v1/internal/construction/run", async (req, reply) => {
    const expected = process.env.INTERNAL_JOB_SECRET ?? "nfc-dev-job-secret";
    const provided = req.headers["x-job-secret"];
    if (provided !== expected) {
      return sendError(reply, 401, "UNAUTHORIZED", "Invalid job secret.");
    }
    const summary = await runAllConstructionCycles();
    return { success: true, data: summary };
  });

  app.get("/api/v1/multiplayer/worlds", async (req, reply) => {
    try {
      await requireAuth(req);
      const worlds = await getActiveWorlds();
      return { success: true, data: { worlds } };
    } catch (err) {
      return handleAuthError(reply, err);
    }
  });

  app.post("/api/v1/multiplayer/invite", async (req, reply) => {
    try {
      const auth = await requireAuth(req);
      const invite = await createWorldInvite(auth.playerId);
      return { success: true, data: invite };
    } catch (err) {
      return handleAuthError(reply, err);
    }
  });

  app.post("/api/v1/multiplayer/join", async (req, reply) => {
    try {
      const auth = await requireAuth(req);
      const body = (req.body ?? {}) as { code?: string };
      if (!body.code) {
        return sendError(reply, 400, "INVALID_REQUEST", "Invite code required.");
      }
      const session = await joinWorldByInvite({
        visitorPlayerId: auth.playerId,
        code: body.code,
      });
      return { success: true, data: session };
    } catch (err) {
      return handleAuthError(reply, err);
    }
  });

  app.get("/api/v1/multiplayer/worlds/:worldId/snapshot", async (req, reply) => {
    try {
      await requireAuth(req);
      const { worldId } = req.params as { worldId: string };
      const snapshot = await getWorldSnapshotForVisitor(worldId);
      return { success: true, data: snapshot };
    } catch (err) {
      return handleAuthError(reply, err);
    }
  });
}

function handleAuthError(reply: FastifyReply, err: unknown) {
  if (err && typeof err === "object" && "statusCode" in err) {
    const e = err as Error & { statusCode: number; code?: string };
    return sendError(
      reply,
      e.statusCode,
      e.code ?? "UNAUTHORIZED",
      e.message,
    );
  }
  const message = err instanceof Error ? err.message : "Request failed";
  return sendError(reply, 500, "INTERNAL_ERROR", message);
}
