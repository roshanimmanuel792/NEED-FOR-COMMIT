/** WebSocket protocol — docs/NETWORKING.md, docs/API.md */

import type { VehicleState } from "@nfc/types";

export type ClientMessage =
  | { type: "Authenticate"; token: string }
  | { type: "JoinWorld"; worldId: string }
  | { type: "LeaveWorld" }
  | { type: "MoveVehicle"; state: VehicleState; seq: number };

export type RemotePlayer = {
  playerId: string;
  displayName: string;
};

export type ServerMessage =
  | { type: "Authenticated"; playerId: string }
  | {
      type: "WorldSnapshot";
      worldId: string;
      hostPlayerId: string;
      players: RemotePlayer[];
    }
  | { type: "PlayerJoined"; playerId: string; displayName: string }
  | { type: "PlayerLeft"; playerId: string }
  | { type: "VehiclePosition"; playerId: string; state: VehicleState; seq: number }
  | { type: "HostDisconnected"; worldId: string }
  | { type: "WorldUpdated"; worldId: string; version: number }
  | {
      type: "ConstructionCompleted";
      worldId: string;
      version: number;
      projectType: string;
      targetEntity: string;
    }
  | { type: "DistrictUnlocked"; worldId: string; version: number; district: string }
  | { type: "Error"; code: string; message: string };

export function parseClientMessage(raw: string): ClientMessage | null {
  try {
    const data = JSON.parse(raw) as ClientMessage;
    if (!data || typeof data !== "object" || !("type" in data)) return null;
    return data;
  } catch {
    return null;
  }
}

export function parseServerMessage(raw: string): ServerMessage | null {
  try {
    const data = JSON.parse(raw) as ServerMessage;
    if (!data || typeof data !== "object" || !("type" in data)) return null;
    return data;
  } catch {
    return null;
  }
}
