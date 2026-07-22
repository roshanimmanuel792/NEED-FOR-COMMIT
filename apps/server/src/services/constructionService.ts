/**
 * Construction Engine — docs/SYSTEM_DESIGN.md, docs/PROGRESSION.md
 *
 * Only this service may turn Build Points into persistent world changes.
 * Cycles are intentionally delayed; growth is discovered on login / reload.
 */

import { gameplayConfig } from "@nfc/config";
import { createLogger } from "@nfc/shared";
import {
  findWorldByPlayerId,
  listAllWorlds,
  listConstruction,
  runConstructionCycleForWorld,
  type ConstructionCycleResult,
} from "../db/repositories.js";
import { getProgress } from "../db/repositories.js";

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
    if (Number(active.rows[0]?.count ?? 0) > 0) return;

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
    if (garage && garage.building_level < gameplayConfig.construction.maxBuildingLevel) {
      await client.query(
        `INSERT INTO construction_queue (
           world_id, project_type, target_entity, required_points, current_points, status
         ) VALUES ($1, 'building_upgrade', $2, $3, 0, 'queued')`,
        [worldId, garage.plot_id, costs.building_upgrade * garage.building_level],
      );
    }

    const mainRoad = roads.rows.find((r) => r.road_type === "main");
    if (mainRoad && mainRoad.upgrade_level < gameplayConfig.construction.maxRoadLevel) {
      await client.query(
        `INSERT INTO construction_queue (
           world_id, project_type, target_entity, required_points, current_points, status
         ) VALUES ($1, 'road_upgrade', $2, $3, 0, 'queued')`,
        [worldId, mainRoad.road_type, costs.road_upgrade * mainRoad.upgrade_level],
      );
    }

    const locked = districts.rows.find((d) => !d.unlocked);
    if (locked) {
      await client.query(
        `INSERT INTO construction_queue (
           world_id, project_type, target_entity, required_points, current_points, status
         ) VALUES ($1, 'district_unlock', $2, $3, 0, 'queued')`,
        [worldId, locked.district_type, costs.district_unlock],
      );
    }

    log.info(`Seeded construction queue for world ${worldId}`);
  });
}

export async function runConstructionCycleForPlayer(
  playerId: string,
): Promise<ConstructionCycleResult | null> {
  const world = await findWorldByPlayerId(playerId);
  if (!world) return null;

  await ensureConstructionQueue(world.id);

  const budget = Math.max(
    gameplayConfig.construction.minPointsPerCycle,
    gameplayConfig.construction.maxPointsPerCycle,
  );

  const result = await runConstructionCycleForWorld(world.id, playerId, budget);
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
