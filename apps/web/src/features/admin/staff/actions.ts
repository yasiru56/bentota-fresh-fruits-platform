"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { api } from "@/data/api";
import { type ActionResult, authorize, failed } from "@/data/auth";
import { fieldErrorsFrom } from "../products/schemas";

/**
 * Staff management, Admin only. An Admin can't change or remove themselves,
 * and the last Admin can't be removed (the API checks this too).
 */
const role = z.enum(["admin", "manager"]);
const password = z.string().min(10, "Use at least 10 characters").max(72);

const newStaffSchema = z.object({
  name: z.string().trim().min(2, "Enter their name").max(80),
  email: z.email("Enter a valid email"),
  role,
  password,
});

async function call(path: string, init: Parameters<typeof api>[1]): Promise<ActionResult> {
  try {
    const res = await api<{ message: string }>(path, { ...init, auth: true });
    revalidatePath("/admin/staff");
    return { ok: true, message: res.message };
  } catch (error) {
    return failed(error);
  }
}

export async function addStaff(input: z.input<typeof newStaffSchema>): Promise<ActionResult> {
  const auth = await authorize("admin");
  if ("error" in auth) return auth.error;
  const parsed = newStaffSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }
  return call("/v1/admin/staff", { body: parsed.data });
}

export async function setStaffRole(
  userId: string,
  newRole: "admin" | "manager",
): Promise<ActionResult> {
  const auth = await authorize("admin");
  if ("error" in auth) return auth.error;
  if (!z.uuid().safeParse(userId).success || !role.safeParse(newRole).success) {
    return { ok: false, error: "Invalid change." };
  }
  if (userId === auth.staff.id) return { ok: false, error: "You can't change your own role." };
  return call(`/v1/admin/staff/${userId}/role`, { method: "PATCH", body: { role: newRole } });
}

export async function setStaffPassword(userId: string, newPassword: string): Promise<ActionResult> {
  const auth = await authorize("admin");
  if ("error" in auth) return auth.error;
  const pw = password.safeParse(newPassword);
  if (!z.uuid().safeParse(userId).success) return { ok: false, error: "Unknown staff member." };
  if (!pw.success) return { ok: false, error: pw.error.issues[0].message };
  return call(`/v1/admin/staff/${userId}/password`, { body: { password: pw.data } });
}

export async function removeStaff(userId: string): Promise<ActionResult> {
  const auth = await authorize("admin");
  if ("error" in auth) return auth.error;
  if (!z.uuid().safeParse(userId).success) return { ok: false, error: "Unknown staff member." };
  if (userId === auth.staff.id) return { ok: false, error: "You can't remove yourself." };
  return call(`/v1/admin/staff/${userId}`, { method: "DELETE" });
}
