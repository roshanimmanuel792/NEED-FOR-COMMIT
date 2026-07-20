import type { GeneratedWorldLayout } from "@nfc/world";

const API = import.meta.env.VITE_API_URL ?? "/api/v1";

interface WorldResponse {
  success: boolean;
  data?: {
    worldSeed: number;
    spawnPoint: [number, number, number];
    starterPlots: GeneratedWorldLayout["starterPlots"];
    reservedDistricts: GeneratedWorldLayout["reservedDistricts"];
  };
  error?: { message: string };
}

export async function fetchWorld(): Promise<GeneratedWorldLayout> {
  const res = await fetch(`${API}/world`);
  const body = (await res.json()) as WorldResponse;
  if (!body.success || !body.data) {
    throw new Error(body.error?.message ?? "World request failed");
  }
  return {
    seed: body.data.worldSeed,
    spawnPoint: body.data.spawnPoint,
    starterPlots: body.data.starterPlots,
    reservedDistricts: body.data.reservedDistricts,
  };
}
