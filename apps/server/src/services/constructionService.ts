/**
 * Construction Engine — docs/SYSTEM_DESIGN.md, docs/PROGRESSION.md
 *
 * Only this service may turn Build Points into persistent world changes.
 * Cycles are intentionally delayed; growth is discovered on login / reload.
 */

import { gameplayConfig } from "@nfc/config";
import { createLogger } from "@nfc/shared";
import { nextEligibleDistrict } from "@nfc/world";
import type { DistrictType } from "@nfc/types";
import {
  findWorldByPlayerId,
  listAllWorlds,
  listConstruction,
  runConstructionCycleForWorld,
  type ConstructionCycleResult,
} from "../db/repositories.js";
import { getProgress } from "../db/repositories.js";
import { broadcastConstructionResult } from "./multiplayerRooms.js";

const log = createLogger("construction");

/** Ensure every world has a starter construction queue (never relocates buildings). */
export async function ensureConstructionQueue(worldId: string): Promise<void> {
  const { withTransaction } = await import("@nfc/db");
  await withTransaction(async (client) => {
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
      `queue-seed:${worldId}`,
    ]);

    const active = await client.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM construction_queue
       WHERE world_id = $1 AND status IN ('queued', 'in_progress')`,
      [worldId],
    );
    const activeCount = Number(active.rows[0]?.count ?? 0);

    const buildings = await client.query<{
      plot_id: string;
      building_kind: string;
      building_level: number;
    }>(`SELECT plot_id, building_kind, building_level FROM buildings WHERE world_id = $1`, [
      worldId,
    ]);
    const roads = await client.query<{ road_type: string; upgrade_level: number }>(
      `SELECT road_type, upgrade_level FROM roads WHERE world_id = $1`,
      [worldId],
    );
    const districts = await client.query<{ district_type: string; unlocked: boolean }>(
      `SELECT district_type, unlocked FROM districts WHERE world_id = $1`,
      [worldId],
    );

    const costs = gameplayConfig.construction.projectCosts;

    const townCenter = buildings.rows.find((b) => b.building_kind === "town_center");
    if (
      activeCount === 0 &&
      townCenter &&
      townCenter.building_level < gameplayConfig.construction.maxBuildingLevel
    ) {
      await client.query(
        `INSERT INTO construction_queue (
           world_id, project_type, target_entity, required_points, current_points, status
         ) VALUES ($1, 'building_upgrade', $2, $3, 0, 'queued')`,
        [
          worldId,
          townCenter.plot_id,
          costs.building_upgrade * townCenter.building_level,
        ],
      );
    }

    const garage = buildings.rows.find((b) => b.building_kind === "garage");
    if (
      activeCount === 0 &&
      garage &&
      garage.building_level < gameplayConfig.construction.maxBuildingLevel
    ) {
      await client.query(
        `INSERT INTO construction_queue (
           world_id, project_type, target_entity, required_points, current_points, status
         ) VALUES ($1, 'building_upgrade', $2, $3, 0, 'queued')`,
        [worldId, garage.plot_id, costs.building_upgrade * garage.building_level],
      );
    }

    const repositoryBuilding = buildings.rows
      .filter(
        (building) =>
          building.building_kind === "repository" &&
          building.building_level < gameplayConfig.construction.maxBuildingLevel,
      )
      .sort((a, b) => a.building_level - b.building_level)[0];
    if (activeCount === 0 && repositoryBuilding) {
      await client.query(
        `INSERT INTO construction_queue (
           world_id, project_type, target_entity, required_points, current_points, status
         ) VALUES ($1, 'building_upgrade', $2, $3, 0, 'queued')`,
        [
          worldId,
          repositoryBuilding.plot_id,
          costs.building_upgrade * repositoryBuilding.building_level,
        ],
      );
    }

    const mainRoad = roads.rows.find((r) => r.road_type === "main");
    if (
      activeCount === 0 &&
      mainRoad &&
      mainRoad.upgrade_level < gameplayConfig.construction.maxRoadLevel
    ) {
      await client.query(
        `INSERT INTO construction_queue (
           world_id, project_type, target_entity, required_points, current_points, status
         ) VALUES ($1, 'road_upgrade', $2, $3, 0, 'queued')`,
        [worldId, mainRoad.road_type, costs.road_upgrade * mainRoad.upgrade_level],
      );
    }

    const progress = await client.query<{ developer_level: number; player_id: string }>(
      `SELECT dp.developer_level, dp.player_id
       FROM developer_progress dp
       JOIN worlds w ON w.player_id = dp.player_id
       WHERE w.id = $1`,
      [worldId],
    );
    const level = progress.rows[0]?.developer_level ?? 1;
    const ownerPlayerId = progress.rows[0]?.player_id;
    const activeDistrictRows = await client.query<{
      id: string;
      target_entity: string;
      current_points: number;
    }>(
      `SELECT id, target_entity, current_points
       FROM construction_queue
       WHERE world_id = $1 AND project_type = 'district_unlock'
         AND status IN ('queued', 'in_progress')
       FOR UPDATE`,
      [worldId],
    );
    for (const project of activeDistrictRows.rows) {
      const requiredLevel =
        gameplayConfig.districtUnlockLevels[
          project.target_entity as keyof typeof gameplayConfig.districtUnlockLevels
        ] ?? 999;
      if (level >= requiredLevel) continue;
      if (ownerPlayerId && project.current_points > 0) {
        await client.query(
          `UPDATE developer_progress
           SET build_points = build_points + $2, updated_at = NOW()
           WHERE player_id = $1`,
          [ownerPlayerId, project.current_points],
        );
      }
      await client.query(`DELETE FROM construction_queue WHERE id = $1`, [project.id]);
    }
    const activeDistrict = await client.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM construction_queue
       WHERE world_id = $1 AND project_type = 'district_unlock'
         AND status IN ('queued', 'in_progress')`,
      [worldId],
    );
    const nextDistrict = nextEligibleDistrict(
      districts.rows
        .filter((district) => district.unlocked)
        .map((district) => district.district_type as DistrictType),
      level,
    );
    if (nextDistrict && Number(activeDistrict.rows[0]?.count ?? 0) === 0) {
      await client.query(
        `INSERT INTO construction_queue (
           world_id, project_type, target_entity, required_points, current_points, status
         ) VALUES ($1, 'district_unlock', $2, $3, 0, 'queued')`,
        [worldId, nextDistrict, costs.district_unlock],
      );
    }

    log.info(`Seeded construction queue for world ${worldId}`);
  });
}

/**
 * Top up Build Points when the bank is too low to finish the next project.
 * Used for demo play + first-login welcome fund so growth is visible.
 */
export async function ensureGrowthBudget(
  playerId: string,
  options?: { welcome?: boolean; demo?: boolean },
): Promise<{ granted: number; buildPoints: number }> {
  const { query } = await import("@nfc/db");
  const progress = await getProgress(playerId);
  if (!progress) return { granted: 0, buildPoints: 0 };

  const minBalance = gameplayConfig.construction.projectCosts.building_upgrade;
  if (progress.build_points >= minBalance) {
    return { granted: 0, buildPoints: progress.build_points };
  }

  // Real players only get a one-time welcome fund (no repeat free BP).
  if (!options?.demo) {
    if (!options?.welcome) {
      return { granted: 0, buildPoints: progress.build_points };
    }
    if (progress.lifetime_sessions > 0 || progress.build_points > 0) {
      return { granted: 0, buildPoints: progress.build_points };
    }
  }

  const grant = Math.max(
    0,
    gameplayConfig.construction.maxPointsPerCycle * 2 - progress.build_points,
  );
  if (grant <= 0) {
    return { granted: 0, buildPoints: progress.build_points };
  }

  const updated = await query<{ build_points: number }>(
    `UPDATE developer_progress
     SET build_points = build_points + $2, updated_at = NOW()
     WHERE player_id = $1
     RETURNING build_points`,
    [playerId, grant],
  );
  const buildPoints = updated.rows[0]?.build_points ?? progress.build_points + grant;
  log.info(`Granted ${grant} BP to ${playerId} (balance=${buildPoints})`);
  return { granted: grant, buildPoints };
}

export async function runConstructionCycleForPlayer(
  playerId: string,
  options?: { seedBudget?: boolean; demo?: boolean },
): Promise<ConstructionCycleResult | null> {
  const world = await findWorldByPlayerId(playerId);
  if (!world) return null;

  await ensureConstructionQueue(world.id);

  if (options?.seedBudget || options?.demo) {
    await ensureGrowthBudget(playerId, {
      demo: options.demo,
      welcome: options.seedBudget && !options.demo,
    });
  }

  const budget = Math.max(
    gameplayConfig.construction.minPointsPerCycle,
    gameplayConfig.construction.maxPointsPerCycle,
  );

  const result = await runConstructionCycleForWorld(world.id, playerId, budget);
  broadcastConstructionResult({
    worldId: result.worldId,
    version: result.worldVersion,
    completedProjects: result.completedProjects,
  });
  log.info(
    `Cycle world=${world.id} spent=${result.spentPoints} completed=${result.completedProjects.length} bpLeft=${result.remainingBuildPoints}`,
  );
  return result;
}

export async function runAllConstructionCycles(): Promise<{
  worlds: number;
  spent: number;
  completed: number;
}> {
  const worlds = await listAllWorlds();
  let spent = 0;
  let completed = 0;

  for (const world of worlds) {
    await ensureConstructionQueue(world.id);
    const result = await runConstructionCycleForWorld(
      world.id,
      world.player_id,
      gameplayConfig.construction.maxPointsPerCycle,
    );
    broadcastConstructionResult({
      worldId: result.worldId,
      version: result.worldVersion,
      completedProjects: result.completedProjects,
    });
    spent += result.spentPoints;
    completed += result.completedProjects.length;
  }

  return { worlds: worlds.length, spent, completed };
}

export async function getConstructionView(playerId: string) {
  const world = await findWorldByPlayerId(playerId);
  if (!world) return { projects: [], buildPoints: 0 };

  await ensureConstructionQueue(world.id);
  const [projects, progress] = await Promise.all([
    listConstruction(world.id),
    getProgress(playerId),
  ]);

  return {
    projects,
    buildPoints: progress?.build_points ?? 0,
    worldVersion: world.current_version,
  };
}
