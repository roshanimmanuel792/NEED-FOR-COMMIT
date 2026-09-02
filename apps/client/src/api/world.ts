import { generateDistrictRegions, type GeneratedWorldLayout } from "@nfc/world";
import { authHeaders } from "../auth/session";
import { API_BASE as API } from "./base";

interface WorldResponse {
  success: boolean;
  data?: {
    id: string;
    worldSeed: number;
    spawnPoint: [number, number, number];
    starterPlots: GeneratedWorldLayout["starterPlots"];
    reservedDistricts: GeneratedWorldLayout["reservedDistricts"];
    unlockedDistricts: NonNullable<GeneratedWorldLayout["unlockedDistricts"]>;
    unlockLevels: NonNullable<GeneratedWorldLayout["unlockLevels"]>;
    roads?: GeneratedWorldLayout["roads"];
    currentVersion?: number;
  };
  error?: { message: string };
}

export type ClientWorld = GeneratedWorldLayout & {
  id: string;
  currentVersion?: number;
};

export async function fetchWorld(): Promise<ClientWorld> {
  const res = await fetch(`${API}/world`, { headers: authHeaders() });
  const body = (await res.json()) as WorldResponse;
  if (!body.success || !body.data) {
    throw new Error(body.error?.message ?? "World request failed");
  }
  return {
    id: body.data.id,
    seed: body.data.worldSeed,
    spawnPoint: body.data.spawnPoint,
    starterPlots: body.data.starterPlots,
    reservedDistricts: body.data.reservedDistricts,
    districtRegions: generateDistrictRegions(body.data.worldSeed),
    unlockedDistricts: body.data.unlockedDistricts,
    unlockLevels: body.data.unlockLevels,
    roads: body.data.roads,
    currentVersion: body.data.currentVersion,
  };
}
