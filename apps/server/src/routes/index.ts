import type { FastifyInstance } from "fastify";
import { levelFromXp, xpProgressInLevel } from "@nfc/progression";
import { DEMO_PLAYER_ID, findPlayerById } from "../db/repositories.js";
import {
  loadConstructionQueue,
  loadOrCreateWorld,
  loadProgression,
} from "../services/worldService.js";

export async function registerRoutes(app: FastifyInstance) {
  app.get("/api/v1/health", async () => ({
    success: true,
    data: { status: "ok", service: "need-for-commits", persistence: "postgres" },
  }));

  app.get("/api/v1/version", async () => ({
    success: true,
    data: { version: "0.1.0", api: "v1" },
  }));

  app.get("/api/v1/me", async (_req, reply) => {
    const progress = await loadProgression(DEMO_PLAYER_ID);
    const player = await findPlayerById(DEMO_PLAYER_ID);
    if (!player) {
      return reply.code(500).send({
        success: false,
        error: { code: "PLAYER_NOT_FOUND", message: "Demo player could not be created." },
      });
    }

    return {
      success: true,
      data: {
        id: player.id,
        username: player.username,
        displayName: player.display_name,
        avatarUrl: player.avatar_url,
        developerLevel: progress.developer_level,
        githubConnected: false,
      },
    };
  });

  app.get("/api/v1/progression", async () => {
    const progress = await loadProgression(DEMO_PLAYER_ID);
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

  app.get("/api/v1/world", async (_req, reply) => {
    try {
      const world = await loadOrCreateWorld(DEMO_PLAYER_ID);
      return { success: true, data: world };
    } catch (err) {
      const message = err instanceof Error ? err.message : "World load failed";
      return reply.code(500).send({
        success: false,
        error: { code: "WORLD_NOT_FOUND", message },
      });
    }
  });

  app.get("/api/v1/world/summary", async () => {
    const world = await loadOrCreateWorld(DEMO_PLAYER_ID);
    const progress = await loadProgression(DEMO_PLAYER_ID);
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

  app.get("/api/v1/construction", async () => {
    const projects = await loadConstructionQueue(DEMO_PLAYER_ID);
    return {
      success: true,
      data: {
        projects: projects.map((p) => ({
          id: p.id,
          projectType: p.project_type,
          targetEntity: p.target_entity,
          requiredPoints: p.required_points,
          currentPoints: p.current_points,
          status: p.status,
        })),
      },
    };
  });

  app.get("/api/v1/auth/github", async (_req, reply) => {
    reply.code(501).send({
      success: false,
      error: {
        code: "GITHUB_OAUTH_NOT_CONFIGURED",
        message: "GitHub OAuth will be wired in Phase 3. Use demo /me for now.",
      },
    });
  });
}
