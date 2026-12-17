import { buildApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { createPool } from "./db.ts";
import { createStorage } from "./storage.ts";

/**
 * Starts the API. On SIGTERM (sent by Docker, ECS and Kubernetes before they
 * stop a container) it stops taking new requests, finishes the open ones,
 * closes the database pool and exits.
 */
const config = loadConfig();
const db = createPool(config);
const storage = createStorage(config);
const app = await buildApp({ config, db, storage });

let closing = false;
async function shutdown(signal: string) {
  if (closing) return;
  closing = true;
  app.log.info({ signal }, "shutting down");
  // Hard stop if something hangs.
  setTimeout(() => process.exit(1), 10_000).unref();
  try {
    await app.close();
    await db.end();
    process.exit(0);
  } catch (error) {
    app.log.error({ err: error }, "error during shutdown");
    process.exit(1);
  }
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

try {
  await app.listen({ host: config.HOST, port: config.PORT });
} catch (error) {
  app.log.error({ err: error }, "could not start");
  process.exit(1);
}
