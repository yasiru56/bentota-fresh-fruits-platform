import { createHash, randomBytes } from "node:crypto";
import type { Queryable } from "../db.ts";

export type Role = "admin" | "manager";

export interface StaffUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

/** A new random secret (256 bits), safe to put in a cookie or a link. */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Only the hash is stored in the database. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  db: Queryable,
  userId: string,
  ttlHours: number,
  userAgent: string | undefined,
): Promise<{ token: string; expiresAt: Date }> {
  const token = newToken();
  const { rows } = await db.query<{ expires_at: Date }>(
    `insert into sessions (user_id, token_hash, user_agent, expires_at)
     values ($1, $2, $3, now() + make_interval(hours => $4))
     returning expires_at`,
    [userId, hashToken(token), userAgent?.slice(0, 300) ?? null, ttlHours],
  );
  return { token, expiresAt: rows[0].expires_at };
}

/**
 * The staff member for a session token, or null when the token is unknown or
 * expired. Sessions slide: each use pushes the end date out again, but at most
 * once an hour (fewer writes).
 */
export async function findSession(
  db: Queryable,
  token: string,
  ttlHours: number,
): Promise<{ user: StaffUser; sessionId: string } | null> {
  if (!/^[\w-]{40,60}$/.test(token)) return null;
  const { rows } = await db.query<{
    session_id: string;
    last_used_at: Date;
    id: string;
    email: string;
    name: string;
    role: Role;
  }>(
    `select s.id as session_id, s.last_used_at, u.id, u.email, u.name, u.role
     from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)],
  );
  const row = rows[0];
  if (!row) return null;

  if (Date.now() - row.last_used_at.getTime() > 3_600_000) {
    await db.query(
      `update sessions set last_used_at = now(), expires_at = now() + make_interval(hours => $2)
       where id = $1`,
      [row.session_id, ttlHours],
    );
  }
  return {
    sessionId: row.session_id,
    user: { id: row.id, email: row.email, name: row.name, role: row.role },
  };
}

export async function deleteSession(db: Queryable, token: string): Promise<void> {
  await db.query("delete from sessions where token_hash = $1", [hashToken(token)]);
}

/** Logs a user out everywhere (after a password change or when staff are removed). */
export async function deleteUserSessions(
  db: Queryable,
  userId: string,
  exceptSessionId?: string,
): Promise<void> {
  await db.query("delete from sessions where user_id = $1 and id is distinct from $2", [
    userId,
    exceptSessionId ?? null,
  ]);
}
