/**
 * Multiplayer HTTP API — docs/API.md Multiplayer Endpoints
 * Visitors never permanently modify host progression.
 */

import {
  createInvite,
  listJoinableWorlds,
  loadWorldOwner,
  resolveInvite,
} from "./multiplayerRooms.js";
import { findWorldByPlayerId } from "../db/repositories.js";
import { loadOrCreateWorld } from "./worldService.js";

export async function getActiveWorlds() {
  return listJoinableWorlds();
}

export async function createWorldInvite(playerId: string) {
  const world = await findWorldByPlayerId(playerId);
  if (!world) {
    // Ensure host has a world before inviting
    const created = await loadOrCreateWorld(playerId);
    const invite = createInvite(created.id, playerId);
    return {
      code: invite.code,
      worldId: created.id,
      expiresInMinutes: 60,
    };
  }
  const invite = createInvite(world.id, playerId);
  return {
    code: invite.code,
    worldId: world.id,
    expiresInMinutes: 60,
  };
}

export async function joinWorldByInvite(input: {
  visitorPlayerId: string;
  code: string;
}) {
  const invite = resolveInvite(input.code);
  if (!invite) {
    throw Object.assign(new Error("Invite not found or expired"), {
      statusCode: 404,
      code: "INVITE_NOT_FOUND",
    });
  }

  const owned = await loadWorldOwner(invite.worldId);
  if (!owned) {
    throw Object.assign(new Error("Host world not found"), {
      statusCode: 404,
      code: "WORLD_NOT_FOUND",
    });
  }

  // Visitors may join their own world too (solo host) — allowed
  return {
    worldId: owned.world.id,
    hostPlayerId: owned.host.id,
    hostDisplayName: owned.host.display_name,
    sessionId: `${owned.world.id}:${input.visitorPlayerId}`,
    wsPath: "/game",
  };
}

export async function getWorldSnapshotForVisitor(worldId: string) {
  const owned = await loadWorldOwner(worldId);
  if (!owned) {
    throw Object.assign(new Error("World not found"), {
      statusCode: 404,
      code: "WORLD_NOT_FOUND",
    });
  }
  // Read-only host snapshot. Construction / session / XP endpoints remain
  // scoped to the authenticated player and never accept a host worldId.
  const world = await loadOrCreateWorld(owned.host.id);
  return {
    ...world,
    hostPlayerId: owned.host.id,
    hostDisplayName: owned.host.display_name,
    visitorCanModify: false as const,
  };
}
