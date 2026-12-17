import { type NextRequest, NextResponse } from "next/server";
import { api } from "@/data/api";
import { setSessionCookie } from "@/data/session";

/**
 * Lands here from the password-reset email. Swaps the one-time token for a
 * session, then sends the user to My account to set a new password.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const token = url.searchParams.get("token") ?? "";

  let ok = false;
  try {
    const session = await api<{ token: string; expiresAt: string }>(
      "/v1/auth/password-reset/redeem",
      { body: { token } },
    );
    await setSessionCookie(session.token, session.expiresAt);
    ok = true;
  } catch {
    ok = false;
  }

  const target = url.clone();
  target.search = "";
  target.pathname = ok ? "/admin/account" : "/admin/login";
  if (!ok) target.searchParams.set("error", "link");
  return NextResponse.redirect(target);
}
