import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { hashPassword } from "../../auth/passwords.ts";
import { deleteUserSessions } from "../../auth/sessions.ts";
import { PG, pgCode, transaction } from "../../db.ts";
import { ApiError, badRequest, conflict, notFound, parseOr400 } from "../../errors.ts";
import { passwordSchema } from "../auth.ts";

const role = z.enum(["admin", "manager"]);
const uuid = z.uuid();

const newStaffSchema = z.object({
  name: z.string().trim().min(2, "Enter their name").max(80),
  email: z.email("Enter a valid email").transform((e) => e.toLowerCase()),
  role,
  password: passwordSchema,
});

/**
 * Staff management, Admin only. An Admin can't change or remove themselves,
 * and the last Admin can't be removed.
 */
export async function adminStaffRoutes(app: FastifyInstance) {
  const { db } = app.deps;
  const adminOnly = { preHandler: app.requireAdmin };

  app.get("/staff", adminOnly, async () => {
    const { rows } = await db.query(
      "select id, name, email, role, last_login_at, created_at from users order by created_at",
    );
    return { staff: rows };
  });

  app.post("/staff", adminOnly, async (request, reply) => {
    const s = parseOr400(newStaffSchema, request.body);
    try {
      await db.query(
        "insert into users (name, email, role, password_hash) values ($1, $2, $3, $4)",
        [s.name, s.email, s.role, await hashPassword(s.password)],
      );
    } catch (error) {
      if (pgCode(error) === PG.UNIQUE_VIOLATION) {
        throw conflict("A login with this email already exists.", { email: "Already used" });
      }
      throw error;
    }
    request.log.info({ email: s.email, role: s.role }, "staff added");
    return reply.status(201).send({
      message: `${s.name} can now log in as ${s.role === "admin" ? "an Admin" : "a Manager"}. Give them the temporary password and ask them to change it in My account.`,
    });
  });

  app.patch<{ Params: { id: string } }>("/staff/:id/role", adminOnly, async (request) => {
    const body = z.object({ role }).safeParse(request.body);
    if (!uuid.safeParse(request.params.id).success || !body.success)
      throw badRequest("Invalid change.");
    if (request.params.id === request.staff!.id)
      throw badRequest("You can't change your own role.");
    await transaction(db, async (tx) => {
      // Lock the admins so two changes at once can't remove the last one.
      const admins = await tx.query("select id from users where role = 'admin' for update");
      const target = await tx.query<{ role: string }>("select role from users where id = $1", [
        request.params.id,
      ]);
      if (!target.rows[0]) throw notFound("Staff member not found.");
      if (target.rows[0].role === "admin" && body.data.role !== "admin" && admins.rowCount! <= 1) {
        throw new ApiError(409, "LAST_ADMIN", "Keep at least one Admin.");
      }
      await tx.query("update users set role = $1 where id = $2", [
        body.data.role,
        request.params.id,
      ]);
    });
    return { message: "Role changed." };
  });

  app.post<{ Params: { id: string } }>("/staff/:id/password", adminOnly, async (request) => {
    if (!uuid.safeParse(request.params.id).success) throw notFound("Unknown staff member.");
    const pw = passwordSchema.safeParse(
      (request.body as { password?: unknown } | undefined)?.password,
    );
    if (!pw.success) throw badRequest(pw.error.issues[0].message);
    const { rowCount } = await db.query("update users set password_hash = $1 where id = $2", [
      await hashPassword(pw.data),
      request.params.id,
    ]);
    if (!rowCount) throw notFound("Unknown staff member.");
    // Their old sessions end: they log in with the temporary password.
    await deleteUserSessions(db, request.params.id);
    return { message: "Temporary password set. Ask them to change it in My account." };
  });

  app.delete<{ Params: { id: string } }>("/staff/:id", adminOnly, async (request) => {
    if (!uuid.safeParse(request.params.id).success) throw notFound("Unknown staff member.");
    if (request.params.id === request.staff!.id) throw badRequest("You can't remove yourself.");
    await transaction(db, async (tx) => {
      const admins = await tx.query("select id from users where role = 'admin' for update");
      const target = await tx.query<{ role: string }>("select role from users where id = $1", [
        request.params.id,
      ]);
      if (!target.rows[0]) throw notFound("Staff member not found.");
      if (target.rows[0].role === "admin" && admins.rowCount! <= 1) {
        throw new ApiError(409, "LAST_ADMIN", "Keep at least one Admin.");
      }
      // Sessions and reset links go with the user (on delete cascade).
      await tx.query("delete from users where id = $1", [request.params.id]);
    });
    request.log.info({ userId: request.params.id }, "staff removed");
    return { message: "Access removed." };
  });
}
