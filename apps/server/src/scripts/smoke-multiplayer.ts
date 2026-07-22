import { closePool, createPool, query } from "@nfc/db";
import { loadEnv } from "@nfc/shared";
import { signSessionToken } from "../auth/tokens.js";

loadEnv();
createPool();

const players = await query<{ id: string; username: string }>(
  `SELECT id, username FROM players ORDER BY created_at ASC LIMIT 2`,
);
if (players.rows.length < 2) throw new Error("Two players are required for multiplayer smoke");
const [host, visitor] = players.rows;
if (!host || !visitor) throw new Error("Players missing");

const hostToken = await signSessionToken({ playerId: host.id, username: host.username });
const visitorToken = await signSessionToken({
  playerId: visitor.id,
  username: visitor.username,
});

const inviteResponse = await fetch("http://localhost:3000/api/v1/multiplayer/invite", {
  method: "POST",
  headers: { Authorization: `Bearer ${hostToken}`, "Content-Type": "application/json" },
  body: "{}",
});
const invite = (await inviteResponse.json()) as {
  success: boolean;
  data?: { code: string; worldId: string };
};
if (!invite.success || !invite.data) throw new Error("Invite creation failed");

const joinResponse = await fetch("http://localhost:3000/api/v1/multiplayer/join", {
  method: "POST",
  headers: { Authorization: `Bearer ${visitorToken}`, "Content-Type": "application/json" },
  body: JSON.stringify({ code: invite.data.code }),
});
if (!joinResponse.ok) throw new Error("Invite join failed");

function connect(token: string, worldId: string) {
  return new Promise<{ socket: WebSocket; players: Array<{ playerId: string; displayName: string }> }>(
    (resolve, reject) => {
      const socket = new WebSocket("ws://localhost:3000/game");
      const timeout = setTimeout(() => reject(new Error("WebSocket join timeout")), 5000);
      socket.addEventListener("open", () =>
        socket.send(JSON.stringify({ type: "Authenticate", token })),
      );
      socket.addEventListener("message", (event) => {
        const message = JSON.parse(String(event.data)) as {
          type: string;
          players?: Array<{ playerId: string; displayName: string }>;
        };
        if (message.type === "Authenticated") {
          socket.send(JSON.stringify({ type: "JoinWorld", worldId }));
        }
        if (message.type === "WorldSnapshot") {
          clearTimeout(timeout);
          resolve({ socket, players: message.players ?? [] });
        }
      });
      socket.addEventListener("error", () => reject(new Error("WebSocket error")));
    },
  );
}

const hostConnection = await connect(hostToken, invite.data.worldId);
const visitorConnection = await connect(visitorToken, invite.data.worldId);
if (visitorConnection.players.length !== 2) throw new Error("Presence snapshot missing player");
if (visitorConnection.players.some((player) => !player.displayName)) {
  throw new Error("Player display name missing");
}

const relayed = new Promise<void>((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error("Vehicle relay timeout")), 3000);
  visitorConnection.socket.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data)) as { type: string; playerId?: string };
    if (message.type === "VehiclePosition" && message.playerId === host.id) {
      clearTimeout(timeout);
      resolve();
    }
  });
});
hostConnection.socket.send(
  JSON.stringify({
    type: "MoveVehicle",
    seq: 1,
    state: {
      position: [2, 0.5, 3],
      rotation: [0, 0, 0, 1],
      velocity: [0, 0, 0],
      steering: 0,
      brake: 0,
      throttle: 0,
    },
  }),
);
await relayed;

visitorConnection.socket.close();
hostConnection.socket.close();
await closePool();
console.log("Multiplayer smoke passed: invite, presence, names, vehicle relay");
