import type { FastifyInstance } from "fastify";
import { parseClientMessage, type ServerMessage } from "@nfc/networking";
import { createLogger } from "@nfc/shared";

const log = createLogger("ws");

export async function registerGameSocket(app: FastifyInstance) {
  app.get("/game", { websocket: true }, (socket) => {
    log.info("Client connected");

    const send = (msg: ServerMessage) => {
      socket.send(JSON.stringify(msg));
    };

    socket.on("message", (raw) => {
      const text = typeof raw === "string" ? raw : raw.toString();
      const msg = parseClientMessage(text);
      if (!msg) {
        send({ type: "Error", code: "INVALID_PACKET", message: "Malformed message" });
        return;
      }

      switch (msg.type) {
        case "Authenticate":
          send({
            type: "Authenticated",
            playerId: "00000000-0000-4000-8000-000000000001",
          });
          break;
        case "JoinWorld":
          send({
            type: "PlayerJoined",
            playerId: "00000000-0000-4000-8000-000000000001",
            displayName: "Demo Developer",
          });
          break;
        case "LeaveWorld":
          send({
            type: "PlayerLeft",
            playerId: "00000000-0000-4000-8000-000000000001",
          });
          break;
        case "MoveVehicle":
          // Echo for local smoke-test — real interest management comes later
          send({
            type: "VehiclePosition",
            playerId: "00000000-0000-4000-8000-000000000001",
            state: msg.state,
            seq: msg.seq,
          });
          break;
        default:
          send({ type: "Error", code: "UNKNOWN_TYPE", message: "Unhandled message type" });
      }
    });

    socket.on("close", () => log.info("Client disconnected"));
  });
}
