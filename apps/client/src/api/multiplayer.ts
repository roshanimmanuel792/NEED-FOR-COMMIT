import { authHeaders, getToken } from "../auth/session";
import { API_BASE as API } from "./base";

export interface JoinableWorld {
  worldId: string;
  hostPlayerId: string;
  hostDisplayName: string;
  hostUsername: string;
  onlinePlayers: number;
}

export interface InviteResult {
  code: string;
  worldId: string;
  expiresInMinutes: number;
}

export interface JoinResult {
  worldId: string;
  hostPlayerId: string;
  hostDisplayName: string;
  sessionId: string;
  wsPath: string;
}

export async function listMultiplayerWorlds(): Promise<JoinableWorld[]> {
  const res = await fetch(`${API}/multiplayer/worlds`, { headers: authHeaders() });
  const body = (await res.json()) as {
    success: boolean;
    data?: { worlds: JoinableWorld[] };
    error?: { message: string };
  };
  if (!body.success || !body.data) {
    throw new Error(body.error?.message ?? "Failed to list worlds");
  }
  return body.data.worlds;
}

export async function createInvite(): Promise<InviteResult> {
  const res = await fetch(`${API}/multiplayer/invite`, {
    method: "POST",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    body: "{}",
  });
  const body = (await res.json()) as {
    success: boolean;
    data?: InviteResult;
    error?: { message: string };
  };
  if (!body.success || !body.data) {
    throw new Error(body.error?.message ?? "Failed to create invite");
  }
  return body.data;
}

export async function joinWithCode(code: string): Promise<JoinResult> {
  const res = await fetch(`${API}/multiplayer/join`, {
    method: "POST",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
  const body = (await res.json()) as {
    success: boolean;
    data?: JoinResult;
    error?: { message: string };
  };
  if (!body.success || !body.data) {
    throw new Error(body.error?.message ?? "Failed to join world");
  }
  return body.data;
}

export async function fetchHostWorldSnapshot(worldId: string) {
  const res = await fetch(`${API}/multiplayer/worlds/${worldId}/snapshot`, {
    headers: authHeaders(),
  });
  const body = (await res.json()) as {
    success: boolean;
    data?: {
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
      reservedDistricts: string[];
      unlockedDistricts: string[];
      unlockLevels: Record<string, number>;
      roads?: Array<{ type: string; level: number }>;
      hostPlayerId: string;
      hostDisplayName: string;
      visitorCanModify: boolean;
    };
    error?: { message: string };
  };
  if (!body.success || !body.data) {
    throw new Error(body.error?.message ?? "Failed to load host world");
  }
  return body.data;
}

export function getWsUrl(): string {
  const configured = import.meta.env.VITE_WS_URL;
  if (configured && String(configured).trim().length > 0) return configured;
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/game`;
}

export function authTokenForWs(): string {
  return getToken() ?? "demo";
}
