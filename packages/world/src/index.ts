/**
 * World generation + evolution — docs/WORLD.md, docs/WORLD_GENERATION.md
 *
 * Generation happens once. Evolution happens forever.
 * Never relocate buildings. Never regenerate the city.
 */

import { gameplayConfig } from "@nfc/config";
import type { DistrictType } from "@nfc/types";

export interface StarterPlot {
  id: string;
  kind: string;
  position: [number, number, number];
  buildingLevel?: number;
  repositoryId?: string | null;
  repositoryName?: string | null;
  repositoryVisibility?: "public" | "private";
}

export interface DistrictRegion {
  type: DistrictType;
  center: [number, number, number];
  size: [number, number];
  accent: string;
  terrain: "town" | "coast" | "industrial" | "airport" | "mountain" | "future";
}

/**
 * Road upgrade state. Persisted per world and raised by the Construction
 * Engine; surfaced to clients so completed roadwork is actually visible
 * (docs/DESIGN_PRINCIPLES.md, Principle 7).
 */
export interface RoadState {
  type: string;
  level: number;
}

export interface GeneratedWorldLayout {
  seed: number;
  starterPlots: StarterPlot[];
  reservedDistricts: DistrictType[];
  spawnPoint: [number, number, number];
  districtRegions: DistrictRegion[];
  unlockedDistricts?: DistrictType[];
  unlockLevels?: Record<DistrictType, number>;
  roads?: RoadState[];
}

/** Derive an immutable world seed from player identity (first login only). */
export function createWorldSeed(playerId: string): number {
  return hashString(`nfc-world:${playerId}`);
}

/**
 * Stage 3 — handcrafted starter town foundation.
 * Geometry is simplified for V0; plots are permanent.
 */
export function generateStarterLayout(seed: number): GeneratedWorldLayout {
  const rng = mulberry32(seed);

  const starterPlots: StarterPlot[] = [
    { id: "plot-garage", kind: "garage", position: [0, 0, 8] },
    { id: "plot-home", kind: "starter_home", position: [-12, 0, 4] },
    { id: "plot-town-center", kind: "town_center", position: [0, 0, -20] },
    { id: "plot-fuel", kind: "fuel_station", position: [18, 0, 6] },
    { id: "plot-coffee", kind: "coffee_shop", position: [-8, 0, -8] },
    { id: "plot-workshop", kind: "workshop", position: [10, 0, -6] },
  ];

  // Slight decorative jitter for uniqueness without moving identity plots
  for (const plot of starterPlots) {
    plot.position[0] += (rng() - 0.5) * 0.5;
    plot.position[2] += (rng() - 0.5) * 0.5;
  }

  return {
    seed,
    starterPlots,
    reservedDistricts: Object.keys(
      gameplayConfig.districtUnlockLevels,
    ) as DistrictType[],
    spawnPoint: [0, 0.5, 6.6],
    districtRegions: generateDistrictRegions(seed),
  };
}

/** Stage 4 — districts are reserved once and access changes over time. */
export function generateDistrictRegions(seed: number): DistrictRegion[] {
  const offset = ((seed % 11) - 5) * 0.35;
  return [
    { type: "starter_town", center: [0, 0, 0], size: [90, 90], accent: "#72b36a", terrain: "town" },
    { type: "downtown", center: [0, 0, -105], size: [100, 90], accent: "#71a7c8", terrain: "town" },
    { type: "harbor", center: [-115, 0, -105 + offset], size: [105, 90], accent: "#4bb8bd", terrain: "coast" },
    { type: "industrial", center: [115, 0, -100 - offset], size: [105, 95], accent: "#cf8b4b", terrain: "industrial" },
    { type: "airport", center: [0, 0, -220], size: [150, 90], accent: "#a7b2bf", terrain: "airport" },
    { type: "mountains", center: [125, 0, -220], size: [110, 100], accent: "#788d68", terrain: "mountain" },
    { type: "ai_district", center: [-125, 0, -220], size: [110, 100], accent: "#9b77dc", terrain: "future" },
  ];
}

export function getDistrictUnlockOrder(): DistrictType[] {
  return (Object.entries(gameplayConfig.districtUnlockLevels) as Array<[DistrictType, number]>)
    .sort((a, b) => a[1] - b[1])
    .map(([district]) => district);
}

export function nextEligibleDistrict(
  unlocked: readonly DistrictType[],
  developerLevel: number,
): DistrictType | null {
  const unlockedSet = new Set(unlocked);
  return (
    getDistrictUnlockOrder().find(
      (district) =>
        !unlockedSet.has(district) &&
        developerLevel >= gameplayConfig.districtUnlockLevels[district],
    ) ?? null
  );
}

/** Stage 5 — stable repository plot. Existing assignments are persisted and never moved. */
export function generateRepositoryPlot(
  seed: number,
  githubRepositoryId: number | string,
  slot: number,
): StarterPlot {
  const id = String(githubRepositoryId);
  const localSeed = hashString(`${seed}:repo:${id}`);
  const rng = mulberry32(localSeed);
  const columns = 6;
  const col = slot % columns;
  const row = Math.floor(slot / columns);
  return {
    id: `plot-repo-${id}`,
    kind: "repository",
    position: [
      -34 + col * 13 + (rng() - 0.5) * 1.5,
      0,
      -56 - row * 13 + (rng() - 0.5) * 1.5,
    ],
  };
}

/** Mulberry32 — deterministic PRNG for world gen */
function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
