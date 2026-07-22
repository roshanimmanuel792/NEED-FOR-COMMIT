import { authHeaders } from "../auth/session";

const API = import.meta.env.VITE_API_URL ?? "/api/v1";

export interface ProgressionData {
  xp: number;
  level: number;
  progress: { current: number; next: number; ratio: number };
  buildPoints: number;
  lifetimeSessions: number;
}

export async function fetchProgression(): Promise<ProgressionData> {
  const res = await fetch(`${API}/progression`, { headers: authHeaders() });
  const body = (await res.json()) as {
    success: boolean;
    data?: ProgressionData;
    error?: { message: string };
  };
  if (!body.success || !body.data) {
    throw new Error(body.error?.message ?? "Progression request failed");
  }
  return body.data;
}

export async function analyzeSessionNow(): Promise<unknown> {
  const res = await fetch(`${API}/sessions/analyze/now`, {
    method: "POST",
    headers: authHeaders(),
  });
  const body = (await res.json()) as {
    success: boolean;
    data?: unknown;
    error?: { message: string };
  };
  if (!body.success) {
    throw new Error(body.error?.message ?? "Session analysis failed");
  }
  return body.data;
}
