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
import { createWorldSeed, generateStarterLayout } from "@nfc/world";
import {
  DEMO_PLAYER_ID,
  createWorld,
  ensureDemoPlayer,
  findWorldByPlayerId,
  getProgress,
  listBuildings,
  listConstruction,
  listDistricts,
  type BuildingRow,
  type WorldRow,
} from "../db/repositories.js";
import { ensureConstructionQueue } from "./constructionService.js";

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
  }));
}

function toLoadedWorld(
  world: WorldRow,
  buildings: BuildingRow[],
  unlockedDistricts: DistrictType[],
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
    await ensureConstructionQueue(existing.id);
    const [buildings, districts] = await Promise.all([
      listBuildings(existing.id),
      listDistricts(existing.id),
    ]);
    const unlocked = districts
      .filter((d) => d.unlocked)
      .map((d) => d.district_type);
    return toLoadedWorld(existing, buildings, unlocked);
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

  const [buildings, districts] = await Promise.all([
    listBuildings(world.id),
    listDistricts(world.id),
  ]);
  const unlocked = districts
    .filter((d) => d.unlocked)
    .map((d) => d.district_type);

  await ensureConstructionQueue(world.id);
  return toLoadedWorld(world, buildings, unlocked);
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
