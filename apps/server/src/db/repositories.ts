/**
 * Server repositories — SQL only lives here (docs/ARCHITECTURE.md).
 */

import { query, withTransaction } from "@nfc/db";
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
    "SELECT * FROM buildings WHERE world_id = $1 ORDER BY plot_id",
    [worldId],
  );
  return result.rows;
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
