import Fastify from "fastify";
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import { createPool, closePool } from "@nfc/db";
import { createLogger, loadEnv } from "@nfc/shared";
import { registerRoutes } from "./routes/index.js";
import { registerGameSocket } from "./ws/game.js";

loadEnv();

const log = createLogger("server");
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "0.0.0.0";

async function main() {
  createPool();
  log.info("Postgres pool ready");

  const app = Fastify({ logger: false });

  await app.register(cors, { origin: true });
  await app.register(websocket);

  await registerRoutes(app);
  await registerGameSocket(app);

  const shutdown = async () => {
    log.info("Shutting down…");
    await app.close();
    await closePool();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());

  await app.listen({ port, host });
  log.info(`API listening on http://${host}:${port}/api/v1`);
}

main().catch((err) => {
  log.error("Failed to start server", err);
  process.exit(1);
});
