import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { dummyPasswordHash, hashPassword, verifyPassword } from "../auth/passwords.ts";
import {
  createSession,
  deleteSession,
  deleteUserSessions,
  hashToken,
  newToken,
  type Role,
} from "../auth/sessions.ts";
import { transaction } from "../db.ts";
import { ApiError, badRequest, parseOr400 } from "../errors.ts";

const RESET_LINK_MINUTES = 60;

const loginSchema = z.object({
  email: z.email("Enter your email").transform((e) => e.toLowerCase()),
  password: z.string().min(1, "Enter your password").max(200),
});

export const passwordSchema = z.string().min(10, "Use at least 10 characters").max(72);

/**
 * Staff logins. The web app keeps the session token in an httpOnly cookie and
 * sends it to the API as "Authorization: Bearer <token>".
 */
export async function authRoutes(app: FastifyInstance) {
  const { db, config, mailer } = app.deps;
  const strict = { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } };

  app.post("/login", strict, async (request) => {
    const { email, password } = parseOr400(
      loginSchema,
      request.body,
      "Enter your email and password.",
    );
    const { rows } = await db.query<{
      id: string;
      email: string;
      name: string;
      role: Role;
      password_hash: string;
    }>("select id, email, name, role, password_hash from users where email = $1", [email]);
    const user = rows[0];
    // Check a password even when the email is unknown, so both answers take the same time.
    const ok = await verifyPassword(password, user?.password_hash ?? (await dummyPasswordHash()));
    if (!user || !ok) {
      request.log.warn({ email }, "login failed");
      throw new ApiError(401, "INVALID_LOGIN", "Email or password is not right.");
    }
    await db.query("update users set last_login_at = now() where id = $1", [user.id]);
    const session = await createSession(
      db,
      user.id,
      config.SESSION_TTL_HOURS,
      request.headers["user-agent"],
    );
    request.log.info({ userId: user.id }, "login");
    return {
      token: session.token,
      expiresAt: session.expiresAt,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    };
  });

  app.post("/logout", async (request, reply) => {
    if (request.sessionToken) await deleteSession(db, request.sessionToken);
    return reply.status(204).send();
  });

  app.get("/me", { preHandler: app.requireStaff }, async (request) => ({ user: request.staff }));

  app.patch("/me", { preHandler: app.requireStaff }, async (request) => {
    const body = parseOr400(
      z.object({ name: z.string().trim().min(2, "Enter your name (2–80 characters).").max(80) }),
      request.body,
      "Enter your name (2–80 characters).",
    );
    await db.query("update users set name = $1 where id = $2", [body.name, request.staff!.id]);
    return { user: { ...request.staff!, name: body.name } };
  });

  app.post("/me/password", { preHandler: app.requireStaff }, async (request, reply) => {
    const body = parseOr400(
      z.object({ password: passwordSchema }),
      request.body,
      "Use at least 10 characters.",
    );
    await db.query("update users set password_hash = $1 where id = $2", [
      await hashPassword(body.password),
      request.staff!.id,
    ]);
    // Log out every other device that used the old password.
    await deleteUserSessions(db, request.staff!.id, request.sessionId ?? undefined);
    return reply.status(204).send();
  });

  /**
   * Forgot password: emails a one-time link that logs the person in, so they
   * can set a new password in My account. Same answer whether or not the
   * email exists (no account guessing).
   */
  app.post("/password-reset", strict, async (request, reply) => {
    const parsed = z.object({ email: z.email() }).safeParse(request.body);
    if (!parsed.success) throw badRequest("Enter a valid email.");
    const email = parsed.data.email.toLowerCase();
    const { rows } = await db.query<{ id: string }>("select id from users where email = $1", [
      email,
    ]);
    if (rows[0]) {
      const token = newToken();
      await db.query(
        `insert into auth_tokens (user_id, purpose, token_hash, expires_at)
         values ($1, 'password-reset', $2, now() + make_interval(mins => $3))`,
        [rows[0].id, hashToken(token), RESET_LINK_MINUTES],
      );
      const link = `${config.SITE_URL.replace(/\/$/, "")}/admin/auth/confirm?token=${token}`;
      const text = [
        "Someone asked to reset the password for your Benthota Fresh Fruits staff account.",
        "",
        `Open this link within ${RESET_LINK_MINUTES} minutes, then set a new password in My account:`,
        link,
        "",
        "If it wasn't you, you can ignore this email.",
      ].join("\n");
      void mailer.send({ to: email, subject: "Reset your password", text });
      request.log.info({ userId: rows[0].id }, "password reset link created");
    }
    return reply.status(202).send({ ok: true });
  });

  /** Swaps a one-time link token for a session. The token can't be used again. */
  app.post("/password-reset/redeem", strict, async (request) => {
    const token = z.object({ token: z.string().min(20).max(100) }).safeParse(request.body);
    if (!token.success) throw new ApiError(400, "INVALID_LINK", "This link is not valid.");

    return transaction(db, async (tx) => {
      const { rows } = await tx.query<{ user_id: string }>(
        `update auth_tokens set used_at = now()
         where token_hash = $1 and purpose = 'password-reset' and used_at is null and expires_at > now()
         returning user_id`,
        [hashToken(token.data.token)],
      );
      if (!rows[0])
        throw new ApiError(400, "INVALID_LINK", "This link has expired or was already used.");
      const user = (
        await tx.query<{ id: string; email: string; name: string; role: Role }>(
          "select id, email, name, role from users where id = $1",
          [rows[0].user_id],
        )
      ).rows[0];
      const session = await createSession(
        tx,
        user.id,
        config.SESSION_TTL_HOURS,
        request.headers["user-agent"],
      );
      return { token: session.token, expiresAt: session.expiresAt, user };
    });
  });
}
