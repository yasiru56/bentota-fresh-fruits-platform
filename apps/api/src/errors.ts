import type { ZodError } from "zod";

/**
 * An error the API answers on purpose. The web app reads `code` to decide what
 * to show; `message` is written for the person using the site.
 *
 *   { "error": { "code": "VALIDATION", "message": "...", "fieldErrors": { "name": "..." } } }
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string>;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    extra: { fieldErrors?: Record<string, string>; details?: Record<string, unknown> } = {},
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = extra.fieldErrors;
    this.details = extra.details;
  }
}

export const badRequest = (message: string, fieldErrors?: Record<string, string>) =>
  new ApiError(400, "VALIDATION", message, { fieldErrors });
export const unauthorized = (message = "Your session has ended. Please log in again.") =>
  new ApiError(401, "UNAUTHORIZED", message);
export const forbidden = (message = "Only an Admin can do this.") =>
  new ApiError(403, "FORBIDDEN", message);
export const notFound = (message = "Not found.") => new ApiError(404, "NOT_FOUND", message);
export const conflict = (message: string, fieldErrors?: Record<string, string>) =>
  new ApiError(409, "CONFLICT", message, { fieldErrors });

/** Turns zod issues into { "packs.0.price": "Enter a price" } for forms. */
export function fieldErrorsFrom(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

/** Parses input with a zod schema, or throws a 400 with field errors. */
export function parseOr400<T>(
  schema: {
    safeParse(input: unknown): { success: true; data: T } | { success: false; error: ZodError };
  },
  input: unknown,
  message = "Please fix the highlighted fields.",
): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw badRequest(message, fieldErrorsFrom(parsed.error));
  return parsed.data;
}
