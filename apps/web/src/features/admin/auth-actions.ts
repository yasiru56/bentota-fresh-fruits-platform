"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ApiError, SESSION_COOKIE, api } from "@/data/api";
import { type ActionResult, authorize, failed } from "@/data/auth";
import { clearSessionCookie, setSessionCookie } from "@/data/session";

const loginSchema = z.object({
  email: z.email("Enter your email"),
  password: z.string().min(1, "Enter your password"),
  next: z.string().optional(),
});

/** Only allow redirects back into the admin. */
function safeNext(next: string | undefined): string {
  return next && /^\/admin(\/[\w\-/]*)?$/.test(next) ? next : "/admin";
}

export async function login(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: "Enter your email and password." };

  try {
    const session = await api<{ token: string; expiresAt: string }>("/v1/auth/login", {
      body: { email: parsed.data.email, password: parsed.data.password },
    });
    await setSessionCookie(session.token, session.expiresAt);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return { ok: false, error: "Email or password is not right." };
    }
    return failed(error);
  }
  redirect(safeNext(parsed.data.next));
}

export async function logout(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await api("/v1/auth/logout", { method: "POST", token }).catch(() => {});
  await clearSessionCookie();
  redirect("/admin/login");
}

export async function requestPasswordReset(
  _: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const email = z.email().safeParse(form.get("email"));
  if (!email.success) return { ok: false, error: "Enter a valid email." };
  try {
    await api("/v1/auth/password-reset", { body: { email: email.data } });
  } catch (error) {
    return failed(error);
  }
  // Same answer whether or not the account exists (no account guessing).
  return {
    ok: true,
    message: "If that email belongs to a staff account, we have sent a link to set a new password.",
  };
}

const passwordSchema = z
  .object({
    password: z.string().min(10, "Use at least 10 characters"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    message: "The passwords do not match",
    path: ["confirm"],
  });

export async function changePassword(
  _: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const auth = await authorize();
  if ("error" in auth) return auth.error;

  const parsed = passwordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      error: issue.message,
      fieldErrors: { [String(issue.path[0])]: issue.message },
    };
  }
  try {
    await api("/v1/auth/me/password", { body: { password: parsed.data.password }, auth: true });
  } catch (error) {
    return failed(error);
  }
  return { ok: true, message: "Your password has been changed. Other devices were logged out." };
}

export async function updateMyName(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const auth = await authorize();
  if ("error" in auth) return auth.error;

  const name = z.string().trim().min(2).max(80).safeParse(form.get("name"));
  if (!name.success) return { ok: false, error: "Enter your name (2–80 characters)." };
  try {
    await api("/v1/auth/me", { method: "PATCH", body: { name: name.data }, auth: true });
  } catch (error) {
    return failed(error);
  }
  return { ok: true, message: "Your name has been saved." };
}
