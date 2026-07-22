/**
 * World generation + evolution — docs/WORLD.md, docs/WORLD_GENERATION.md
 *
 * Generation happens once. Evolution happens forever.
 * Never relocate buildings. Never regenerate the city.
 */

import { gameplayConfig } from "@nfc/config";
import { hashString } from "@nfc/shared";
import type { DistrictType } from "@nfc/types";

export interface StarterPlot {
  id: string;
  kind: string;
  position: [number, number, number];
  buildingLevel?: number;
}

export interface GeneratedWorldLayout {
  seed: number;
  starterPlots: StarterPlot[];
  reservedDistricts: DistrictType[];
  spawnPoint: [number, number, number];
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
    spawnPoint: [0, 0.5, 12],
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
