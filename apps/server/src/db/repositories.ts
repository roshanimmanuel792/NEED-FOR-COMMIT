/**
 * Server repositories — SQL only lives here (docs/ARCHITECTURE.md).
 */

import { query, withTransaction, type PoolClient } from "@nfc/db";
import { gameplayConfig } from "@nfc/config";
import { levelFromXp } from "@nfc/progression";
import type { DistrictType } from "@nfc/types";

export const DEMO_PLAYER_ID = "00000000-0000-4000-8000-000000000001";

export interface PlayerRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface ProgressRow {
  player_id: string;
  developer_level: number;
  developer_xp: number;
  build_points: number;
  lifetime_sessions: number;
  total_projects: number;
  updated_at: Date;
}

export interface WorldRow {
  id: string;
  player_id: string;
  world_seed: string;
  current_version: number;
  created_at: Date;
}

export interface DistrictRow {
  id: string;
  world_id: string;
  district_type: DistrictType;
  unlocked: boolean;
  unlock_time: Date | null;
}

export interface BuildingRow {
  id: string;
  world_id: string;
  repository_id: string | null;
  plot_id: string;
  building_kind: string;
  building_level: number;
  construction_state: string;
  position_x: number;
  position_y: number;
  position_z: number;
  repository_name?: string | null;
  repository_visibility?: "public" | "private" | null;
}

export async function findPlayerById(id: string): Promise<PlayerRow | null> {
  const result = await query<PlayerRow>("SELECT * FROM players WHERE id = $1", [id]);
  return result.rows[0] ?? null;
}

export async function ensureDemoPlayer(): Promise<PlayerRow> {
  const existing = await findPlayerById(DEMO_PLAYER_ID);
  if (existing) return existing;

  return withTransaction(async (client) => {
    const player = await client.query<PlayerRow>(
      `INSERT INTO players (id, username, display_name)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE SET updated_at = NOW()
       RETURNING *`,
      [DEMO_PLAYER_ID, "demo-dev", "Demo Developer"],
    );

    await client.query(
      `INSERT INTO developer_progress (player_id)
       VALUES ($1)
       ON CONFLICT (player_id) DO NOTHING`,
      [DEMO_PLAYER_ID],
    );

    return player.rows[0]!;
  });
}

export interface GitHubAccountRow {
  id: string;
  player_id: string;
  github_user_id: string;
  username: string;
  oauth_reference: string | null;
  connected_at: Date;
}

export interface RepositoryRow {
  id: string;
  player_id: string;
  github_repository_id: string;
  name: string;
  visibility: "public" | "private";
  created_at: Date;
}

export async function findGitHubAccountByGithubUserId(
  githubUserId: number,
): Promise<GitHubAccountRow | null> {
  const result = await query<GitHubAccountRow>(
    "SELECT * FROM github_accounts WHERE github_user_id = $1",
    [githubUserId],
  );
  return result.rows[0] ?? null;
}

export async function findGitHubAccountByPlayerId(
  playerId: string,
): Promise<GitHubAccountRow | null> {
  const result = await query<GitHubAccountRow>(
    "SELECT * FROM github_accounts WHERE player_id = $1",
    [playerId],
  );
  return result.rows[0] ?? null;
}

export async function upsertPlayerFromGitHub(input: {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  githubUserId: number;
  encryptedOAuthReference: string;
}): Promise<{ player: PlayerRow; created: boolean }> {
  return withTransaction(async (client) => {
    const existingAccount = await client.query<GitHubAccountRow>(
      "SELECT * FROM github_accounts WHERE github_user_id = $1 FOR UPDATE",
      [input.githubUserId],
    );

    if (existingAccount.rows[0]) {
      const playerId = existingAccount.rows[0].player_id;
      const player = await client.query<PlayerRow>(
        `UPDATE players
         SET username = $2,
             display_name = $3,
             avatar_url = $4,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [playerId, input.username, input.displayName, input.avatarUrl],
      );

      await client.query(
        `UPDATE github_accounts
         SET username = $2, oauth_reference = $3, connected_at = NOW()
         WHERE player_id = $1`,
        [playerId, input.username, input.encryptedOAuthReference],
      );

      return { player: player.rows[0]!, created: false };
    }

    const player = await client.query<PlayerRow>(
      `INSERT INTO players (username, display_name, avatar_url)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [input.username, input.displayName, input.avatarUrl],
    );
    const playerRow = player.rows[0]!;

    await client.query(
      `INSERT INTO developer_progress (player_id) VALUES ($1)`,
      [playerRow.id],
    );

    await client.query(
      `INSERT INTO github_accounts (player_id, github_user_id, username, oauth_reference)
       VALUES ($1, $2, $3, $4)`,
      [playerRow.id, input.githubUserId, input.username, input.encryptedOAuthReference],
    );

    return { player: playerRow, created: true };
  });
}

export async function listRepositories(playerId: string): Promise<RepositoryRow[]> {
  const result = await query<RepositoryRow>(
    `SELECT * FROM repositories
     WHERE player_id = $1
     ORDER BY created_at DESC`,
    [playerId],
  );
  return result.rows;
}

export async function upsertRepositories(
  playerId: string,
  repos: Array<{ githubRepositoryId: number; name: string; visibility: "public" | "private" }>,
): Promise<number> {
  let upserted = 0;
  for (const repo of repos) {
    await query(
      `INSERT INTO repositories (player_id, github_repository_id, name, visibility)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (player_id, github_repository_id)
       DO UPDATE SET name = EXCLUDED.name, visibility = EXCLUDED.visibility`,
      [playerId, repo.githubRepositoryId, repo.name, repo.visibility],
    );
    upserted += 1;
  }
  return upserted;
}

export async function clearGitHubOAuthReference(playerId: string): Promise<void> {
  await query(
    `UPDATE github_accounts SET oauth_reference = NULL WHERE player_id = $1`,
    [playerId],
  );
}

export interface SessionRow {
  id: string;
  player_id: string;
  start_time: Date;
  end_time: Date;
  quality_score: number;
  processed_at: Date | null;
}

export async function listConnectedGitHubAccounts(): Promise<GitHubAccountRow[]> {
  const result = await query<GitHubAccountRow>(
    `SELECT * FROM github_accounts
     WHERE oauth_reference IS NOT NULL
     ORDER BY connected_at DESC`,
  );
  return result.rows;
}

export async function getLatestSession(playerId: string): Promise<SessionRow | null> {
  const result = await query<SessionRow>(
    `SELECT * FROM sessions
     WHERE player_id = $1
     ORDER BY end_time DESC
     LIMIT 1`,
    [playerId],
  );
  return result.rows[0] ?? null;
}

export async function listSessions(
  playerId: string,
  limit = 20,
): Promise<SessionRow[]> {
  const result = await query<SessionRow>(
    `SELECT * FROM sessions
     WHERE player_id = $1
     ORDER BY end_time DESC
     LIMIT $2`,
    [playerId, limit],
  );
  return result.rows;
}

export async function getSessionById(
  playerId: string,
  sessionId: string,
): Promise<SessionRow | null> {
  const result = await query<SessionRow>(
    `SELECT * FROM sessions WHERE id = $1 AND player_id = $2`,
    [sessionId, playerId],
  );
  return result.rows[0] ?? null;
}

/** Returns true if a processed session already exists overlapping this UTC day. */
export async function hasProcessedSessionOnDay(
  playerId: string,
  day: Date,
): Promise<boolean> {
  const result = await query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM sessions
       WHERE player_id = $1
         AND processed_at IS NOT NULL
         AND end_time::date = $2::date
     ) AS exists`,
    [playerId, day.toISOString()],
  );
  return Boolean(result.rows[0]?.exists);
}

export async function recordSessionAndAward(input: {
  playerId: string;
  startTime: Date;
  endTime: Date;
  qualityScore: number;
  developerXp: number;
  buildPoints: number;
}): Promise<{ session: SessionRow; progress: ProgressRow } | null> {
  return withTransaction(async (client) => {
    // Serialize awards per player — prevents StrictMode / double-click races
    await client.query(
      `SELECT pg_advisory_xact_lock(hashtext($1))`,
      [input.playerId],
    );

    const existing = await client.query<{ exists: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM sessions
         WHERE player_id = $1
           AND processed_at IS NOT NULL
           AND end_time::date = CURRENT_DATE
       ) AS exists`,
      [input.playerId],
    );
    if (existing.rows[0]?.exists) {
      return null;
    }

    const progressResult = await client.query<ProgressRow>(
      `SELECT * FROM developer_progress WHERE player_id = $1 FOR UPDATE`,
      [input.playerId],
    );
    const current = progressResult.rows[0];
    if (!current) {
      throw new Error("Developer progress missing");
    }

    const newXp = current.developer_xp + input.developerXp;
    const newBp = current.build_points + input.buildPoints;
    const newLevel = levelFromXp(newXp);

    const session = await client.query<SessionRow>(
      `INSERT INTO sessions (player_id, start_time, end_time, quality_score, processed_at)
       VALUES ($1, $2, $3, $4, NOW())
       RETURNING *`,
      [input.playerId, input.startTime, input.endTime, input.qualityScore],
    );

    const progress = await client.query<ProgressRow>(
      `UPDATE developer_progress
       SET developer_xp = $2,
           build_points = $3,
           developer_level = $4,
           lifetime_sessions = lifetime_sessions + 1,
           updated_at = NOW()
       WHERE player_id = $1
       RETURNING *`,
      [input.playerId, newXp, newBp, newLevel],
    );

    return {
      session: session.rows[0]!,
      progress: progress.rows[0]!,
    };
  });
}

export async function getProgress(playerId: string): Promise<ProgressRow | null> {
  const result = await query<ProgressRow>(
    "SELECT * FROM developer_progress WHERE player_id = $1",
    [playerId],
  );
  return result.rows[0] ?? null;
}

export async function findWorldByPlayerId(playerId: string): Promise<WorldRow | null> {
  const result = await query<WorldRow>(
    "SELECT * FROM worlds WHERE player_id = $1",
    [playerId],
  );
  return result.rows[0] ?? null;
}

export async function listDistricts(worldId: string): Promise<DistrictRow[]> {
  const result = await query<DistrictRow>(
    "SELECT * FROM districts WHERE world_id = $1 ORDER BY district_type",
    [worldId],
  );
  return result.rows;
}

export async function listBuildings(worldId: string): Promise<BuildingRow[]> {
  const result = await query<BuildingRow>(
    `SELECT b.*, r.name AS repository_name, r.visibility AS repository_visibility
     FROM buildings b
     LEFT JOIN repositories r ON r.id = b.repository_id
     WHERE b.world_id = $1
     ORDER BY b.plot_id`,
    [worldId],
  );
  return result.rows;
}

export interface RepositoryBuildingPlacement {
  repositoryId: string;
  plotId: string;
  position: [number, number, number];
}

export async function insertRepositoryBuildings(
  worldId: string,
  placements: RepositoryBuildingPlacement[],
): Promise<{ inserted: number; worldVersion: number }> {
  return withTransaction(async (client) => {
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
      `repo-buildings:${worldId}`,
    ]);
    let inserted = 0;
    for (const placement of placements) {
      const result = await client.query(
        `INSERT INTO buildings (
           world_id, repository_id, plot_id, building_kind, building_level,
           construction_state, position_x, position_y, position_z
         ) VALUES ($1, $2, $3, 'repository', 1, 'completed', $4, $5, $6)
         ON CONFLICT DO NOTHING`,
        [
          worldId,
          placement.repositoryId,
          placement.plotId,
          placement.position[0],
          placement.position[1],
          placement.position[2],
        ],
      );
      inserted += result.rowCount ?? 0;
    }
    let versionResult = await client.query<WorldRow>(
      `SELECT * FROM worlds WHERE id = $1`,
      [worldId],
    );
    if (inserted > 0) {
      versionResult = await client.query<WorldRow>(
        `UPDATE worlds SET current_version = current_version + 1
         WHERE id = $1 RETURNING *`,
        [worldId],
      );
    }
    return {
      inserted,
      worldVersion: versionResult.rows[0]?.current_version ?? 1,
    };
  });
}

export interface ConstructionRow {
  id: string;
  world_id: string;
  project_type: string;
  target_entity: string;
  required_points: number;
  current_points: number;
  status: string;
}

export async function listConstruction(worldId: string): Promise<ConstructionRow[]> {
  const result = await query<ConstructionRow>(
    `SELECT id, world_id, project_type, target_entity,
            required_points, current_points, status
     FROM construction_queue
     WHERE world_id = $1 AND status <> 'completed'
     ORDER BY current_points DESC`,
    [worldId],
  );
  return result.rows;
}

export interface CreateWorldInput {
  playerId: string;
  worldSeed: number;
  districts: Array<{ districtType: DistrictType; unlocked: boolean }>;
  buildings: Array<{
    plotId: string;
    buildingKind: string;
    position: [number, number, number];
  }>;
  roads: Array<{ roadType: string; upgradeLevel: number }>;
}

/** Creates a world exactly once. Callers must not regenerate existing worlds. */
export async function createWorld(input: CreateWorldInput): Promise<WorldRow> {
  return withTransaction(async (client) => {
    const existing = await client.query<WorldRow>(
      "SELECT * FROM worlds WHERE player_id = $1 FOR UPDATE",
      [input.playerId],
    );
    if (existing.rows[0]) {
      return existing.rows[0];
    }

    const world = await client.query<WorldRow>(
      `INSERT INTO worlds (player_id, world_seed, current_version)
       VALUES ($1, $2, 1)
       RETURNING *`,
      [input.playerId, input.worldSeed],
    );
    const worldRow = world.rows[0]!;

    for (const district of input.districts) {
      await client.query(
        `INSERT INTO districts (world_id, district_type, unlocked, unlock_time)
         VALUES ($1, $2, $3, CASE WHEN $3 THEN NOW() ELSE NULL END)`,
        [worldRow.id, district.districtType, district.unlocked],
      );
    }

    for (const building of input.buildings) {
      await client.query(
        `INSERT INTO buildings (
           world_id, plot_id, building_kind, building_level,
           construction_state, position_x, position_y, position_z
         ) VALUES ($1, $2, $3, 1, 'completed', $4, $5, $6)`,
        [
          worldRow.id,
          building.plotId,
          building.buildingKind,
          building.position[0],
          building.position[1],
          building.position[2],
        ],
      );
    }

    for (const road of input.roads) {
      await client.query(
        `INSERT INTO roads (world_id, road_type, upgrade_level)
         VALUES ($1, $2, $3)`,
        [worldRow.id, road.roadType, road.upgradeLevel],
      );
    }

    return worldRow;
  });
}

export async function listAllWorlds(): Promise<WorldRow[]> {
  const result = await query<WorldRow>("SELECT * FROM worlds ORDER BY created_at ASC");
  return result.rows;
}

export async function countActiveConstruction(worldId: string): Promise<number> {
  const result = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM construction_queue
     WHERE world_id = $1 AND status IN ('queued', 'in_progress')`,
    [worldId],
  );
  return Number(result.rows[0]?.count ?? 0);
}

export async function enqueueConstructionProject(input: {
  worldId: string;
  projectType: string;
  targetEntity: string;
  requiredPoints: number;
}): Promise<ConstructionRow> {
  const result = await query<ConstructionRow>(
    `INSERT INTO construction_queue (
       world_id, project_type, target_entity, required_points, current_points, status
     ) VALUES ($1, $2, $3, $4, 0, 'queued')
     RETURNING id, world_id, project_type, target_entity,
               required_points, current_points, status`,
    [input.worldId, input.projectType, input.targetEntity, input.requiredPoints],
  );
  return result.rows[0]!;
}

export async function findBuildingByPlot(
  worldId: string,
  plotId: string,
): Promise<BuildingRow | null> {
  const result = await query<BuildingRow>(
    `SELECT * FROM buildings WHERE world_id = $1 AND plot_id = $2`,
    [worldId, plotId],
  );
  return result.rows[0] ?? null;
}

export async function listRoads(worldId: string) {
  const result = await query<{
    id: string;
    world_id: string;
    road_type: string;
    upgrade_level: number;
  }>(`SELECT * FROM roads WHERE world_id = $1 ORDER BY road_type`, [worldId]);
  return result.rows;
}

export interface ConstructionCycleResult {
  worldId: string;
  playerId: string;
  spentPoints: number;
  completedProjects: string[];
  remainingBuildPoints: number;
  worldVersion: number;
}

/**
 * One construction cycle for a world — docs/SYSTEM_DESIGN.md Construction Cycle.
 * Spends banked Build Points into the queue and applies completed work.
 */
export async function runConstructionCycleForWorld(
  worldId: string,
  playerId: string,
  spendBudget: number,
): Promise<ConstructionCycleResult> {
  return withTransaction(async (client) => {
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
      `construction:${worldId}`,
    ]);

    const progressResult = await client.query<ProgressRow>(
      `SELECT * FROM developer_progress WHERE player_id = $1 FOR UPDATE`,
      [playerId],
    );
    const progress = progressResult.rows[0];
    if (!progress) {
      throw new Error("Developer progress missing");
    }

    const worldResult = await client.query<WorldRow>(
      `SELECT * FROM worlds WHERE id = $1 FOR UPDATE`,
      [worldId],
    );
    const world = worldResult.rows[0];
    if (!world) {
      throw new Error("World missing");
    }

    let available = progress.build_points;
    let budget = Math.min(spendBudget, available);
    let spent = 0;
    const completedProjects: string[] = [];

    const projects = await client.query<ConstructionRow>(
      `SELECT id, world_id, project_type, target_entity,
              required_points, current_points, status
       FROM construction_queue
       WHERE world_id = $1 AND status IN ('queued', 'in_progress')
       ORDER BY
         CASE project_type
           WHEN 'building_upgrade' THEN 0
           WHEN 'road_upgrade' THEN 1
           WHEN 'district_unlock' THEN 2
           ELSE 3
         END,
         CASE status WHEN 'in_progress' THEN 0 ELSE 1 END,
         current_points DESC,
         id ASC
       FOR UPDATE`,
      [worldId],
    );

    for (const project of projects.rows) {
      if (budget <= 0) break;

      if (project.project_type === "district_unlock") {
        const requiredLevel =
          gameplayConfig.districtUnlockLevels[
            project.target_entity as keyof typeof gameplayConfig.districtUnlockLevels
          ] ?? 999;
        if (progress.developer_level < requiredLevel) continue;
      }

      const needed = project.required_points - project.current_points;
      if (needed <= 0) continue;

      const apply = Math.min(budget, needed);
      const nextPoints = project.current_points + apply;
      const completed = nextPoints >= project.required_points;

      await client.query(
        `UPDATE construction_queue
         SET current_points = $2,
             status = $3
         WHERE id = $1`,
        [
          project.id,
          completed ? project.required_points : nextPoints,
          completed ? "completed" : "in_progress",
        ],
      );

      budget -= apply;
      spent += apply;
      available -= apply;

      if (completed) {
        completedProjects.push(`${project.project_type}:${project.target_entity}`);
        await applyCompletedProject(client, {
          worldId,
          playerId,
          projectType: project.project_type,
          targetEntity: project.target_entity,
          developerLevel: progress.developer_level,
        });
      }
    }

    if (spent > 0) {
      await client.query(
        `UPDATE developer_progress
         SET build_points = $2, updated_at = NOW()
         WHERE player_id = $1`,
        [playerId, available],
      );
    }

    let version = world.current_version;
    if (completedProjects.length > 0 || spent > 0) {
      const bumped = await client.query<WorldRow>(
        `UPDATE worlds SET current_version = current_version + 1
         WHERE id = $1
         RETURNING *`,
        [worldId],
      );
      version = bumped.rows[0]!.current_version;
    }

    return {
      worldId,
      playerId,
      spentPoints: spent,
      completedProjects,
      remainingBuildPoints: available,
      worldVersion: version,
    };
  });
}

async function applyCompletedProject(
  client: PoolClient,
  input: {
    worldId: string;
    playerId: string;
    projectType: string;
    targetEntity: string;
    developerLevel: number;
  },
): Promise<void> {
  if (input.projectType === "building_upgrade") {
    const building = await client.query<BuildingRow>(
      `SELECT * FROM buildings WHERE world_id = $1 AND plot_id = $2 FOR UPDATE`,
      [input.worldId, input.targetEntity],
    );
    const row = building.rows[0];
    if (!row) return;
    if (row.building_level >= gameplayConfig.construction.maxBuildingLevel) return;

    await client.query(
      `UPDATE buildings
       SET building_level = building_level + 1,
           construction_state = 'completed'
       WHERE id = $1`,
      [row.id],
    );

    const nextLevel = row.building_level + 1;
    if (nextLevel < gameplayConfig.construction.maxBuildingLevel) {
      await client.query(
        `INSERT INTO construction_queue (
           world_id, project_type, target_entity, required_points, current_points, status
         ) VALUES ($1, 'building_upgrade', $2, $3, 0, 'queued')`,
        [
          input.worldId,
          input.targetEntity,
          gameplayConfig.construction.projectCosts.building_upgrade * nextLevel,
        ],
      );
    }
    return;
  }

  if (input.projectType === "road_upgrade") {
    const road = await client.query<{
      id: string;
      upgrade_level: number;
    }>(
      `SELECT id, upgrade_level FROM roads
       WHERE world_id = $1 AND road_type = $2 FOR UPDATE`,
      [input.worldId, input.targetEntity],
    );
    const row = road.rows[0];
    if (!row) return;
    if (row.upgrade_level >= gameplayConfig.construction.maxRoadLevel) return;

    await client.query(
      `UPDATE roads SET upgrade_level = upgrade_level + 1 WHERE id = $1`,
      [row.id],
    );

    const nextLevel = row.upgrade_level + 1;
    if (nextLevel < gameplayConfig.construction.maxRoadLevel) {
      await client.query(
        `INSERT INTO construction_queue (
           world_id, project_type, target_entity, required_points, current_points, status
         ) VALUES ($1, 'road_upgrade', $2, $3, 0, 'queued')`,
        [
          input.worldId,
          input.targetEntity,
          gameplayConfig.construction.projectCosts.road_upgrade * nextLevel,
        ],
      );
    }
    return;
  }

  if (input.projectType === "district_unlock") {
    const required =
      gameplayConfig.districtUnlockLevels[
        input.targetEntity as keyof typeof gameplayConfig.districtUnlockLevels
      ] ?? 999;
    if (input.developerLevel < required) return;

    await client.query(
      `UPDATE districts
       SET unlocked = TRUE, unlock_time = NOW()
       WHERE world_id = $1 AND district_type = $2 AND unlocked = FALSE`,
      [input.worldId, input.targetEntity],
    );
  }
}
