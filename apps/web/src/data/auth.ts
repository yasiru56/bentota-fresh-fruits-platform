import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ApiError, SESSION_COOKIE, api } from "./api";

/**
 * Data Access Layer for staff. Every admin page and Server Action calls one of
 * these; the API checks the session and the role again on every request.
 *
 *   Admin   — everything, including Staff, Settings and Delivery areas
 *   Manager — products, categories, photos, availability, orders, messages
 */
export type Role = "admin" | "manager";

export interface StaffUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

/** The logged-in staff member, or null. Asked once per request. */
export const getStaff = cache(async (): Promise<StaffUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { user } = await api<{ user: StaffUser }>("/v1/auth/me", { token });
    return user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
});

/** For admin pages: redirects to login when there is no staff session. */
export async function requireStaff(): Promise<StaffUser> {
  const staff = await getStaff();
  if (!staff) redirect("/admin/login");
  return staff;
}

/** For Admin-only pages: Managers are sent to the dashboard with a notice. */
export async function requireAdmin(): Promise<StaffUser> {
  const staff = await requireStaff();
  if (staff.role !== "admin") redirect("/admin?denied=1");
  return staff;
}

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * For Server Actions: returns the staff member, or an error result to send
 * back. Actions never redirect on auth failure, so forms can show the error.
 */
export async function authorize(
  role: Role | "any" = "any",
): Promise<{ staff: StaffUser } | { error: ActionResult<never> }> {
  const staff = await getStaff();
  if (!staff)
    return { error: { ok: false, error: "Your session has ended. Please log in again." } };
  if (role === "admin" && staff.role !== "admin") {
    return { error: { ok: false, error: "Only an Admin can do this." } };
  }
  return { staff };
}

/** Turns an API error into a result a form can show. */
export function failed(error: unknown): {
  ok: false;
  error: string;
  fieldErrors?: Record<string, string>;
} {
  if (error instanceof ApiError) {
    return { ok: false, error: error.message, fieldErrors: error.fieldErrors };
  }
  console.error(error);
  return { ok: false, error: "Something went wrong. Please try again." };
}
