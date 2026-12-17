import { env } from "@/lib/env";

/**
 * Product photos: /media/products/<id>/<file>.webp. The web server fetches
 * them from the API and streams them on, so the API stays private. File names
 * never change, so browsers (and a CDN in front) may keep them for a year.
 */
export async function GET(_request: Request, ctx: RouteContext<"/media/[...path]">) {
  const { path } = await ctx.params;
  const key = path.map(encodeURIComponent).join("/");
  let res: Response;
  try {
    res = await fetch(`${env.apiUrl}/media/${key}`, { signal: AbortSignal.timeout(10_000) });
  } catch {
    return new Response("Photo service unavailable", { status: 503 });
  }
  if (!res.ok || !res.body)
    return new Response("Not found", { status: res.status === 404 ? 404 : 502 });
  return new Response(res.body, {
    headers: {
      "Content-Type": res.headers.get("content-type") ?? "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
