import type { FastifyInstance } from "fastify";
import type { WebSocket } from "@fastify/websocket";
import {
  parseClientMessage,
  type ServerMessage,
} from "@nfc/networking";
import { createLogger } from "@nfc/shared";
import { verifySessionToken } from "../auth/tokens.js";
import { DEMO_PLAYER_ID, findPlayerById } from "../db/repositories.js";
import {
  broadcast,
  getRoom,
  joinRoom,
  leaveRoom,
  loadWorldOwner,
  updateVehicle,
} from "../services/multiplayerRooms.js";

const log = createLogger("ws");

interface ConnState {
  playerId: string | null;
  displayName: string;
  worldId: string | null;
  connectionId: string | null;
}

function send(socket: WebSocket, msg: ServerMessage) {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(msg));
  }
}

export async function registerGameSocket(app: FastifyInstance) {
  app.get("/game", { websocket: true }, (socket) => {
    const state: ConnState = {
      playerId: null,
      displayName: "Driver",
      worldId: null,
      connectionId: null,
    };

    log.info("Client connected");

    socket.on("message", (raw: unknown) => {
      void handleMessage(socket, state, raw);
    });

    socket.on("close", () => {
      if (state.playerId && state.worldId) {
        handleLeave(state);
      }
      log.info("Client disconnected");
    });
  });
}

async function handleMessage(
  socket: WebSocket,
  state: ConnState,
  raw: unknown,
) {
  const text = typeof raw === "string" ? raw : Buffer.isBuffer(raw) ? raw.toString() : String(raw);
  const msg = parseClientMessage(text);
  if (!msg) {
    send(socket, {
      type: "Error",
      code: "INVALID_PACKET",
      message: "Malformed message",
    });
    return;
  }

  switch (msg.type) {
    case "Authenticate": {
      try {
        let playerId = DEMO_PLAYER_ID;
        let displayName = "Demo Developer";

        if (msg.token && msg.token !== "demo") {
          const claims = await verifySessionToken(msg.token);
          playerId = claims.playerId;
          const player = await findPlayerById(playerId);
          displayName = player?.display_name ?? claims.username;
        }

        state.playerId = playerId;
        state.displayName = displayName;
        send(socket, { type: "Authenticated", playerId });
      } catch {
        send(socket, {
          type: "Error",
          code: "UNAUTHORIZED",
          message: "Invalid session token",
        });
      }
      break;
    }

    case "JoinWorld": {
      if (!state.playerId) {
        send(socket, {
          type: "Error",
          code: "UNAUTHORIZED",
          message: "Authenticate first",
        });
        return;
      }

      const owned = await loadWorldOwner(msg.worldId);
      if (!owned) {
        send(socket, {
          type: "Error",
          code: "WORLD_NOT_FOUND",
          message: "World not found",
        });
        return;
      }

      if (state.worldId && state.worldId !== msg.worldId) {
        handleLeave(state);
      }

      const { room, connectionId } = joinRoom({
        worldId: owned.world.id,
        hostPlayerId: owned.host.id,
        playerId: state.playerId,
        displayName: state.displayName,
        send: (payload) => {
          if (socket.readyState === socket.OPEN) socket.send(payload);
        },
      });

      state.worldId = owned.world.id;
      state.connectionId = connectionId;

      send(socket, {
        type: "WorldSnapshot",
        worldId: room.worldId,
        hostPlayerId: room.hostPlayerId,
        players: [...room.members.values()].map((m) => ({
          playerId: m.playerId,
          displayName: m.displayName,
        })),
      });

      broadcast(
        room,
        JSON.stringify({
          type: "PlayerJoined",
          playerId: state.playerId,
          displayName: state.displayName,
        } satisfies ServerMessage),
        state.playerId,
      );
      break;
    }

    case "LeaveWorld": {
      handleLeave(state);
      break;
    }

    case "MoveVehicle": {
      if (!state.playerId || !state.worldId) return;
      const updated = updateVehicle(
        state.worldId,
        state.playerId,
        msg.state,
        msg.seq,
      );
      if (!updated) return;
      broadcast(
        updated.room,
        JSON.stringify({
          type: "VehiclePosition",
          playerId: state.playerId,
          state: msg.state,
          seq: msg.seq,
        } satisfies ServerMessage),
        state.playerId,
      );
      break;
    }

    default:
      send(socket, {
        type: "Error",
        code: "UNKNOWN_TYPE",
        message: "Unhandled message type",
      });
  }
}

function handleLeave(state: ConnState) {
  if (!state.playerId || !state.worldId) return;
  const worldId = state.worldId;
  const playerId = state.playerId;
  const connectionId = state.connectionId ?? undefined;
  const result = leaveRoom(worldId, playerId, connectionId);

  state.worldId = null;
  state.connectionId = null;

  if (result.ignored) return;

  if (result.hostLeft) {
    for (const member of result.remaining) {
      member.send(
        JSON.stringify({
          type: "HostDisconnected",
          worldId,
        } satisfies ServerMessage),
      );
    }
    return;
  }

  const room = getRoom(worldId);
  if (room) {
    broadcast(
      room,
      JSON.stringify({
        type: "PlayerLeft",
        playerId,
      } satisfies ServerMessage),
    );
  } else {
    for (const member of result.remaining) {
      member.send(
        JSON.stringify({
          type: "PlayerLeft",
          playerId,
        } satisfies ServerMessage),
      );
    }
  }
}
