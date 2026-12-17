import { NextResponse, type NextRequest } from "next/server";

/**
 * Admin route guard. Checks the session cookie with the API and sends
 * logged-out visitors to /admin/login. Roles are checked again on the server
 * in every admin page and action, and by the API on every request.
 */
const SESSION_COOKIE = "bff_session";
const PUBLIC_ADMIN_PATHS = ["/admin/login", "/admin/forgot-password", "/admin/auth/confirm"];
const API_URL = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");

/** "unknown" = the API didn't answer (keep the cookie; it may be fine). */
async function checkSession(token: string): Promise<"valid" | "invalid" | "unknown"> {
  try {
    const res = await fetch(`${API_URL}/v1/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5_000),
    });
    if (res.ok) return "valid";
    return res.status === 401 ? "invalid" : "unknown";
  } catch {
    return "unknown";
  }
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_ADMIN_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await checkSession(token) : "invalid";
  const loggedIn = session === "valid";

  let response: NextResponse;
  if (!loggedIn && !isPublic) {
    const login = request.nextUrl.clone();
    login.pathname = "/admin/login";
    login.search = path === "/admin" ? "" : `?next=${encodeURIComponent(path)}`;
    response = NextResponse.redirect(login);
  } else if (loggedIn && path === "/admin/login") {
    const home = request.nextUrl.clone();
    home.pathname = "/admin";
    home.search = "";
    response = NextResponse.redirect(home);
  } else {
    response = NextResponse.next();
  }
  // An old or ended session: remove the cookie so pages don't keep trying it.
  if (token && session === "invalid") response.cookies.delete(SESSION_COOKIE);
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
