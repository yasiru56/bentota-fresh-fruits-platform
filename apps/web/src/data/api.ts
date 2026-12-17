import "server-only";
import { cacheLife } from "next/cache";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

/**
 * The only way the web app reaches data: HTTP calls to the API. Runs on the
 * web server only (never in the browser), so the API can stay on a private
 * network.
 */
export const SESSION_COOKIE = "bff_session";

/** An error answer from the API: { error: { code, message, fieldErrors } }. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string>;
  readonly body: Record<string, unknown>;

  constructor(status: number, code: string, message: string, body: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = body.fieldErrors as Record<string, string> | undefined;
    this.body = body;
  }
}

interface Options {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Sent as JSON. */
  body?: unknown;
  /** Sent as multipart form data (photo uploads). */
  form?: FormData;
  /** Send the staff session from the cookie. */
  auth?: boolean;
  /** Send this session token (when the cookie isn't set yet). */
  token?: string;
  timeoutMs?: number;
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const headers: Record<string, string> = { accept: "application/json" };
  let token = options.token;
  if (options.auth && !token) token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) headers.authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (options.form) {
    body = options.form;
  } else if (options.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  let res: Response;
  try {
    res = await fetch(`${env.apiUrl}${path}`, {
      method: options.method ?? (body ? "POST" : "GET"),
      headers,
      body,
      signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
    });
  } catch (error) {
    console.error(`[api] ${options.method ?? "GET"} ${path} failed:`, (error as Error).message);
    throw new ApiError(
      503,
      "API_UNREACHABLE",
      "The shop is having a problem. Please try again soon.",
    );
  }

  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => ({}))) as { error?: Record<string, unknown> };
  if (!res.ok) {
    const e = data.error ?? {};
    throw new ApiError(
      res.status,
      String(e.code ?? "INTERNAL"),
      String(e.message ?? "Something went wrong. Please try again."),
      e,
    );
  }
  return data as T;
}

/**
 * Public data for cached pages ("use cache"). Sets the cache lifetime itself:
 * a few hours normally. When the API can't be reached (for example during
 * `next build` in CI, or a short outage) the page gets a safe fallback that is
 * kept for about a minute only, so it heals by itself when the API is back.
 * A 404 answer gives `notFoundValue`.
 */
export async function publicData<T>(
  path: string,
  fallback: T,
  notFoundValue: T = fallback,
): Promise<T> {
  try {
    const data = await api<T>(path);
    cacheLife("hours");
    return data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      cacheLife("hours");
      return notFoundValue;
    }
    console.warn(`[api] ${path}: using fallback data for now (${(error as Error).message})`);
    // Not "seconds": under 5 minutes would make it a dynamic hole in prerendered pages.
    cacheLife({ stale: 30, revalidate: 60, expire: 300 });
    return fallback;
  }
}
