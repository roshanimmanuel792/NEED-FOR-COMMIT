/**
 * In-memory multiplayer rooms — docs/NETWORKING.md
 * Host owns persistent world. Visitors are runtime-only.
 */

import { randomBytes } from "node:crypto";
import { query } from "@nfc/db";
import type { VehicleState } from "@nfc/types";
import type { ServerMessage } from "@nfc/networking";
import { createLogger } from "@nfc/shared";
import type { PlayerRow, WorldRow } from "../db/repositories.js";

const log = createLogger("multiplayer");

export interface InviteRecord {
  code: string;
  worldId: string;
  hostPlayerId: string;
  createdAt: number;
}

export interface JoinableWorld {
  worldId: string;
  hostPlayerId: string;
  hostDisplayName: string;
  hostUsername: string;
  onlinePlayers: number;
}

export type SocketSend = (payload: string) => void;

export interface RoomMember {
  playerId: string;
  displayName: string;
  isHost: boolean;
  connectionId: string;
  send: SocketSend;
  lastVehicle?: VehicleState;
  lastSeq?: number;
}

export interface WorldRoom {
  worldId: string;
  hostPlayerId: string;
  members: Map<string, RoomMember>;
}

const INVITE_TTL_MS = 60 * 60 * 1000;
const invites = new Map<string, InviteRecord>();
const rooms = new Map<string, WorldRoom>();

function pruneInvites() {
  const now = Date.now();
  for (const [code, invite] of invites) {
    if (now - invite.createdAt > INVITE_TTL_MS) invites.delete(code);
  }
}

export function createInvite(worldId: string, hostPlayerId: string): InviteRecord {
  pruneInvites();
  const code = randomBytes(4).toString("hex");
  const invite: InviteRecord = {
    code,
    worldId,
    hostPlayerId,
    createdAt: Date.now(),
  };
  invites.set(code.toLowerCase(), { ...invite, code: code.toLowerCase() });
  return { ...invite, code: code.toLowerCase() };
}

export function resolveInvite(code: string): InviteRecord | null {
  pruneInvites();
  const normalized = code.trim().toLowerCase();
  return invites.get(normalized) ?? null;
}

export async function listJoinableWorlds(): Promise<JoinableWorld[]> {
  const result = await query<
    WorldRow & {
      display_name: string;
      username: string;
    }
  >(
    `SELECT w.*, p.display_name, p.username
     FROM worlds w
     JOIN players p ON p.id = w.player_id
     ORDER BY w.created_at DESC
     LIMIT 50`,
  );

  return result.rows.map((row) => ({
    worldId: row.id,
    hostPlayerId: row.player_id,
    hostDisplayName: row.display_name,
    hostUsername: row.username,
    onlinePlayers: rooms.get(row.id)?.members.size ?? 0,
  }));
}

export function getRoom(worldId: string): WorldRoom | undefined {
  return rooms.get(worldId);
}

export function ensureRoom(worldId: string, hostPlayerId: string): WorldRoom {
  let room = rooms.get(worldId);
  if (!room) {
    room = { worldId, hostPlayerId, members: new Map() };
    rooms.set(worldId, room);
  }
  return room;
}

export function joinRoom(input: {
  worldId: string;
  hostPlayerId: string;
  playerId: string;
  displayName: string;
  send: SocketSend;
}): { room: WorldRoom; member: RoomMember; connectionId: string } {
  const room = ensureRoom(input.worldId, input.hostPlayerId);
  const connectionId = randomBytes(8).toString("hex");
  // Replace existing socket for same player (refresh / reconnect)
  room.members.set(input.playerId, {
    playerId: input.playerId,
    displayName: input.displayName,
    isHost: input.playerId === input.hostPlayerId,
    connectionId,
    send: input.send,
  });
  log.info(`Player ${input.playerId} joined world ${input.worldId}`);
  return { room, member: room.members.get(input.playerId)!, connectionId };
}

export function leaveRoom(
  worldId: string,
  playerId: string,
  connectionId?: string,
): {
  closed: boolean;
  hostLeft: boolean;
  ignored: boolean;
  remaining: RoomMember[];
} {
  const room = rooms.get(worldId);
  if (!room) return { closed: false, hostLeft: false, ignored: false, remaining: [] };

  const member = room.members.get(playerId);
  // Stale socket after reconnect — ignore so the live connection stays in the room
  if (connectionId && member && member.connectionId !== connectionId) {
    return {
      closed: false,
      hostLeft: false,
      ignored: true,
      remaining: [...room.members.values()],
    };
  }

  room.members.delete(playerId);
  const hostLeft = Boolean(member?.isHost) || playerId === room.hostPlayerId;

  if (room.members.size === 0 || hostLeft) {
    const remaining = [...room.members.values()];
    rooms.delete(worldId);
    log.info(`Room closed for world ${worldId} (hostLeft=${hostLeft})`);
    return { closed: true, hostLeft, ignored: false, remaining };
  }

  return {
    closed: false,
    hostLeft: false,
    ignored: false,
    remaining: [...room.members.values()],
  };
}

export function broadcast(
  room: WorldRoom,
  payload: string,
  exceptPlayerId?: string,
) {
  for (const member of room.members.values()) {
    if (exceptPlayerId && member.playerId === exceptPlayerId) continue;
    try {
      member.send(payload);
    } catch (err) {
      log.warn(`Failed to send to ${member.playerId}`, err);
    }
  }
}

export function broadcastConstructionResult(input: {
  worldId: string;
  version: number;
  completedProjects: string[];
}) {
  const room = rooms.get(input.worldId);
  if (!room) return;

  for (const completed of input.completedProjects) {
    const separator = completed.indexOf(":");
    const projectType = separator >= 0 ? completed.slice(0, separator) : completed;
    const targetEntity = separator >= 0 ? completed.slice(separator + 1) : "";
    broadcast(
      room,
      JSON.stringify({
        type: "ConstructionCompleted",
        worldId: input.worldId,
        version: input.version,
        projectType,
        targetEntity,
      } satisfies ServerMessage),
    );
    if (projectType === "district_unlock") {
      broadcast(
        room,
        JSON.stringify({
          type: "DistrictUnlocked",
          worldId: input.worldId,
          version: input.version,
          district: targetEntity,
        } satisfies ServerMessage),
      );
    }
  }

  if (input.completedProjects.length > 0) {
    broadcast(
      room,
      JSON.stringify({
        type: "WorldUpdated",
        worldId: input.worldId,
        version: input.version,
      } satisfies ServerMessage),
    );
  }
}

export function updateVehicle(
  worldId: string,
  playerId: string,
  state: VehicleState,
  seq: number,
): { room: WorldRoom; member: RoomMember } | null {
  const room = rooms.get(worldId);
  const member = room?.members.get(playerId);
  if (!room || !member) return null;
  if (member.lastSeq !== undefined && seq <= member.lastSeq) return null;
  const speed = Math.hypot(state.velocity[0], state.velocity[2]);
  if (speed > 80) return null;
  member.lastVehicle = state;
  member.lastSeq = seq;
  return { room, member };
}

export async function loadWorldOwner(worldId: string): Promise<{
  world: WorldRow;
  host: PlayerRow;
} | null> {
  const worldResult = await query<WorldRow>("SELECT * FROM worlds WHERE id = $1", [
    worldId,
  ]);
  const world = worldResult.rows[0];
  if (!world) return null;
  const hostResult = await query<PlayerRow>("SELECT * FROM players WHERE id = $1", [
    world.player_id,
  ]);
  const host = hostResult.rows[0];
  if (!host) return null;
  return { world, host };
}
