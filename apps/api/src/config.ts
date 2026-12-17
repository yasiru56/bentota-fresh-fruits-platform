import { z } from "zod";

/**
 * All settings come from environment variables (12-factor style), so the same
 * build runs on a laptop, in Docker, on AWS and in Kubernetes. A missing or
 * wrong value stops the server at start-up with a clear message.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),

  /** postgres://user:password@host:5432/database */
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  /** Set to "require" when the database needs TLS (for example Amazon RDS). */
  DATABASE_SSL: z.enum(["disable", "require"]).default("disable"),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),

  /** Public web address of the shop, used in email links. */
  SITE_URL: z.url().default("http://localhost:3000"),

  /** Where product photos are kept. "local" = a folder on disk. */
  STORAGE_DRIVER: z.enum(["local"]).default("local"),
  STORAGE_DIR: z.string().default("./storage"),

  /** SMTP server for emails, e.g. smtp://localhost:1025. Empty = log emails instead. */
  SMTP_URL: z.string().default(""),
  EMAIL_FROM: z.string().default("Benthota Fresh Fruits <orders@example.com>"),
  /** Fallback when Admin → Settings → Order rules has no new-order email. */
  SHOP_ORDER_EMAIL: z.string().default(""),

  /** How long a staff login lasts, in hours. */
  SESSION_TTL_HOURS: z.coerce
    .number()
    .int()
    .min(1)
    .max(24 * 30)
    .default(24 * 7),
});

export type Config = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment variables:\n${lines.join("\n")}`);
  }
  return parsed.data;
}
