import { randomUUID } from "node:crypto";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { ZodError } from "zod";
import { findSession, type Role, type StaffUser } from "./auth/sessions.ts";
import type { Config } from "./config.ts";
import type { Db } from "./db.ts";
import type { Mailer } from "./email.ts";
import { ApiError, fieldErrorsFrom, forbidden, unauthorized } from "./errors.ts";
import { adminOrderRoutes } from "./routes/admin/orders.ts";
import { adminProductRoutes } from "./routes/admin/products.ts";
import { adminStaffRoutes } from "./routes/admin/staff.ts";
import { adminStoreRoutes } from "./routes/admin/store.ts";
import { authRoutes } from "./routes/auth.ts";
import { catalogueRoutes } from "./routes/catalogue.ts";
import { healthRoutes } from "./routes/health.ts";
import { mediaRoutes } from "./routes/media.ts";
import { messageRoutes } from "./routes/messages.ts";
import { orderRoutes } from "./routes/orders.ts";
import type { Storage } from "./storage.ts";

export interface Deps {
  config: Config;
  db: Db;
  storage: Storage;
  /** Built from the app's logger when not given (tests pass a fake). */
  mailer?: Mailer;
}

declare module "fastify" {
  interface FastifyInstance {
    deps: Required<Deps>;
    /** preHandler: the request must come from a logged-in staff member. */
    requireStaff: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    /** preHandler: the request must come from an Admin. */
    requireAdmin: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    staff: StaffUser | null;
    sessionId: string | null;
    sessionToken: string | null;
  }
}

export async function buildApp(deps: Deps): Promise<FastifyInstance> {
  const { config } = deps;
  const app = Fastify({
    logger:
      config.NODE_ENV === "test"
        ? false
        : {
            level: config.LOG_LEVEL,
            // Never write passwords or session tokens to the logs.
            redact: ["req.headers.authorization", "req.headers.cookie", "*.password", "*.token"],
          },
    // Keep the request id from the web app (x-request-id) so one id follows a
    // request through both services in the logs.
    requestIdHeader: "x-request-id",
    genReqId: () => randomUUID(),
    trustProxy: true,
    bodyLimit: 1_048_576,
  });

  const { createMailer } = await import("./email.ts");
  const mailer = deps.mailer ?? createMailer(config, app.log);
  app.decorate("deps", { ...deps, mailer } as Required<Deps>);

  await app.register(rateLimit, { global: false });
  await app.register(multipart, { limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5 } });

  // ---------------------------------------------------------------------------
  // Staff sessions: the web app sends "Authorization: Bearer <token>".
  // ---------------------------------------------------------------------------
  app.decorateRequest("staff", null);
  app.decorateRequest("sessionId", null);
  app.decorateRequest("sessionToken", null);

  app.addHook("onRequest", async (request) => {
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) return;
    const token = header.slice(7).trim();
    const found = await findSession(deps.db, token, config.SESSION_TTL_HOURS);
    if (found) {
      request.staff = found.user;
      request.sessionId = found.sessionId;
      request.sessionToken = token;
    }
  });

  const requireRole = (role: Role | "any") => async (request: FastifyRequest) => {
    if (!request.staff) throw unauthorized();
    if (role === "admin" && request.staff.role !== "admin") throw forbidden();
  };
  app.decorate("requireStaff", requireRole("any"));
  app.decorate("requireAdmin", requireRole("admin"));

  // ---------------------------------------------------------------------------
  // Errors: one JSON shape for every failure.
  // ---------------------------------------------------------------------------
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: {
          code: error.code,
          message: error.message,
          fieldErrors: error.fieldErrors,
          ...error.details,
        },
      });
    }
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION",
          message: "Please fix the highlighted fields.",
          fieldErrors: fieldErrorsFrom(error),
        },
      });
    }
    const status = (error as { statusCode?: number }).statusCode ?? 500;
    if (status === 429) {
      return reply.status(429).send({
        error: {
          code: "RATE_LIMITED",
          message: "Too many tries. Please wait a minute and try again.",
        },
      });
    }
    if (status < 500) {
      return reply.status(status).send({
        error: { code: "BAD_REQUEST", message: (error as Error).message },
      });
    }
    request.log.error({ err: error }, "request failed");
    return reply.status(500).send({
      error: { code: "INTERNAL", message: "Something went wrong. Please try again." },
    });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.status(404).send({ error: { code: "NOT_FOUND", message: "Not found." } });
  });

  // ---------------------------------------------------------------------------
  // Routes
  // ---------------------------------------------------------------------------
  await app.register(healthRoutes);
  await app.register(mediaRoutes);
  await app.register(
    async (v1) => {
      await v1.register(catalogueRoutes);
      await v1.register(orderRoutes);
      await v1.register(messageRoutes);
      await v1.register(authRoutes, { prefix: "/auth" });
      await v1.register(
        async (admin) => {
          admin.addHook("preHandler", app.requireStaff);
          await admin.register(adminOrderRoutes);
          await admin.register(adminProductRoutes);
          await admin.register(adminStoreRoutes);
          await admin.register(adminStaffRoutes);
        },
        { prefix: "/admin" },
      );
    },
    { prefix: "/v1" },
  );

  return app;
}
