/**
 * World lifecycle — docs/WORLD_GENERATION.md, docs/SAVE_SYSTEM.md
 *
 * Generation happens once (first load).
 * Evolution happens forever (later phases).
 * Never regenerate an existing world.
 */

import { gameplayConfig } from "@nfc/config";
import { createLogger } from "@nfc/shared";
import type { DistrictType } from "@nfc/types";
import {
  createWorldSeed,
  generateRepositoryPlot,
  generateStarterLayout,
} from "@nfc/world";
import {
  DEMO_PLAYER_ID,
  createWorld,
  ensureDemoPlayer,
  findWorldByPlayerId,
  getProgress,
  insertRepositoryBuildings,
  listBuildings,
  listConstruction,
  listDistricts,
  listRepositories,
  listRoads,
  type BuildingRow,
  type WorldRow,
} from "../db/repositories.js";
import { ensureConstructionQueue } from "./constructionService.js";
import { broadcastConstructionResult } from "./multiplayerRooms.js";

const log = createLogger("world-service");

export interface LoadedWorld {
  id: string;
  playerId: string;
  worldSeed: number;
  currentVersion: number;
  spawnPoint: [number, number, number];
  starterPlots: Array<{
    id: string;
    kind: string;
    position: [number, number, number];
    buildingLevel?: number;
  }>;
  reservedDistricts: DistrictType[];
  unlockedDistricts: DistrictType[];
  unlockLevels: typeof gameplayConfig.districtUnlockLevels;
  buildingCount: number;
  /** Persisted road upgrade levels, so the client can render roadwork. */
  roads: Array<{ type: string; level: number }>;
}

function buildingsToPlots(buildings: BuildingRow[]) {
  return buildings.map((b) => ({
    id: b.plot_id,
    kind: b.building_kind,
    position: [b.position_x, b.position_y, b.position_z] as [
      number,
      number,
      number,
    ],
    buildingLevel: b.building_level,
    repositoryId: b.repository_id,
    repositoryName:
      b.repository_visibility === "private"
        ? "Private repository"
        : (b.repository_name ?? null),
    repositoryVisibility: b.repository_visibility ?? undefined,
  }));
}

export async function assignRepositoryBuildings(playerId: string): Promise<number> {
  const world = await findWorldByPlayerId(playerId);
  if (!world) return 0;
  const [repositories, buildings] = await Promise.all([
    listRepositories(playerId),
    listBuildings(world.id),
  ]);
  const assigned = new Set(
    buildings.map((building) => building.repository_id).filter(Boolean),
  );
  const unmapped = repositories
    .filter((repository) => !assigned.has(repository.id))
    .sort((a, b) =>
      BigInt(a.github_repository_id) < BigInt(b.github_repository_id) ? -1 : 1,
    );
  const existingCount = assigned.size;
  const placements = unmapped.map((repository, index) => {
    const plot = generateRepositoryPlot(
      Number(world.world_seed),
      repository.github_repository_id,
      existingCount + index,
    );
    return {
      repositoryId: repository.id,
      plotId: plot.id,
      position: plot.position,
    };
  });
  if (placements.length === 0) return 0;

  const result = await insertRepositoryBuildings(world.id, placements);
  if (result.inserted > 0) {
    broadcastConstructionResult({
      worldId: world.id,
      version: result.worldVersion,
      completedProjects: placements.map(
        (placement) => `repository_building:${placement.plotId}`,
      ),
    });
  }
  return result.inserted;
}

function toLoadedWorld(
  world: WorldRow,
  buildings: BuildingRow[],
  unlockedDistricts: DistrictType[],
  roads: Array<{ road_type: string; upgrade_level: number }>,
): LoadedWorld {
  const seed = Number(world.world_seed);
  const layout = generateStarterLayout(seed);

  return {
    id: world.id,
    playerId: world.player_id,
    worldSeed: seed,
    currentVersion: world.current_version,
    // Spawn is derived from seed layout (not persisted runtime state)
    spawnPoint: layout.spawnPoint,
    starterPlots: buildingsToPlots(buildings),
    reservedDistricts: layout.reservedDistricts,
    unlockedDistricts,
    unlockLevels: gameplayConfig.districtUnlockLevels,
    buildingCount: buildings.length,
    roads: roads.map((road) => ({
      type: road.road_type,
      level: road.upgrade_level,
    })),
  };
}

/**
 * Load the player's persistent world.
 * Creates starter town on first call only.
 */
export async function loadOrCreateWorld(playerId = DEMO_PLAYER_ID): Promise<LoadedWorld> {
  if (playerId === DEMO_PLAYER_ID) {
    await ensureDemoPlayer();
  } else {
    const progress = await getProgress(playerId);
    if (!progress) {
      throw new Error("Player progress missing — complete GitHub login first");
    }
  }

  const existing = await findWorldByPlayerId(playerId);
  if (existing) {
    log.info(`Loading existing world ${existing.id}`);
    await assignRepositoryBuildings(playerId);
    await ensureConstructionQueue(existing.id);
    const [buildings, districts, roads] = await Promise.all([
      listBuildings(existing.id),
      listDistricts(existing.id),
      listRoads(existing.id),
    ]);
    const unlocked = districts
      .filter((d) => d.unlocked)
      .map((d) => d.district_type);
    return toLoadedWorld(existing, buildings, unlocked, roads);
  }

  log.info(`Creating world for player ${playerId} (first login)`);
  const seed = createWorldSeed(playerId);
  const layout = generateStarterLayout(seed);

  const unlockedStarter: DistrictType[] = ["starter_town", "downtown"];
  const world = await createWorld({
    playerId,
    worldSeed: seed,
    districts: layout.reservedDistricts.map((districtType) => ({
      districtType,
      unlocked: unlockedStarter.includes(districtType),
    })),
    buildings: layout.starterPlots.map((plot) => ({
      plotId: plot.id,
      buildingKind: plot.kind,
      position: plot.position,
    })),
    roads: [
      { roadType: "neighborhood", upgradeLevel: 1 },
      { roadType: "main", upgradeLevel: 1 },
    ],
  });

  const [buildings, districts, roads] = await Promise.all([
    listBuildings(world.id),
    listDistricts(world.id),
    listRoads(world.id),
  ]);
  const unlocked = districts
    .filter((d) => d.unlocked)
    .map((d) => d.district_type);

  await ensureConstructionQueue(world.id);
  return toLoadedWorld(world, buildings, unlocked, roads);
}

export async function loadProgression(playerId = DEMO_PLAYER_ID) {
  if (playerId === DEMO_PLAYER_ID) {
    await ensureDemoPlayer();
  }
  const progress = await getProgress(playerId);
  if (!progress) {
    throw new Error("Developer progress missing");
  }
  return progress;
}

export async function loadConstructionQueue(playerId = DEMO_PLAYER_ID) {
  const world = await findWorldByPlayerId(playerId);
  if (!world) return [];
  return listConstruction(world.id);
}
