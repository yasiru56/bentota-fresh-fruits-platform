import type { FastifyInstance } from "fastify";

/**
 * Health checks for Docker, load balancers and Kubernetes.
 *   /health/live  - the process is running (restart it if this fails)
 *   /health/ready - it can do real work: database and photo store answer
 *                   (send it no traffic while this fails)
 */
export async function healthRoutes(app: FastifyInstance) {
  app.get("/health/live", { logLevel: "warn" }, async () => ({ status: "ok" }));

  app.get("/health/ready", { logLevel: "warn" }, async (_request, reply) => {
    const checks: Record<string, "ok" | "fail"> = { database: "ok", storage: "ok" };
    try {
      await app.deps.db.query("select 1");
    } catch {
      checks.database = "fail";
    }
    try {
      await app.deps.storage.check();
    } catch {
      checks.storage = "fail";
    }
    const ready = Object.values(checks).every((c) => c === "ok");
    return reply.status(ready ? 200 : 503).send({ status: ready ? "ok" : "fail", checks });
  });
}
