import { authHeaders } from "../auth/session";

const API = import.meta.env.VITE_API_URL ?? "/api/v1";

export interface ConstructionProject {
  id: string;
  projectType: string;
  targetEntity: string;
  requiredPoints: number;
  currentPoints: number;
  status: string;
  progressRatio: number;
}

export interface ConstructionData {
  buildPoints: number;
  worldVersion: number;
  projects: ConstructionProject[];
}

export async function fetchConstruction(): Promise<ConstructionData> {
  const res = await fetch(`${API}/construction`, { headers: authHeaders() });
  const body = (await res.json()) as {
    success: boolean;
    data?: ConstructionData;
    error?: { message: string };
  };
  if (!body.success || !body.data) {
    throw new Error(body.error?.message ?? "Construction request failed");
  }
  return body.data;
}

export interface CycleResult {
  worldId: string;
  playerId: string;
  spentPoints: number;
  completedProjects: string[];
  remainingBuildPoints: number;
  worldVersion: number;
}

export async function runConstructionCycle(): Promise<CycleResult | null> {
  const res = await fetch(`${API}/construction/cycle/demo`, {
    method: "POST",
    headers: authHeaders(),
  });
  const body = (await res.json()) as {
    success: boolean;
    data?: CycleResult | null;
    error?: { message: string };
  };
  if (!body.success) {
    throw new Error(body.error?.message ?? "Construction cycle failed");
  }
  return body.data ?? null;
}
