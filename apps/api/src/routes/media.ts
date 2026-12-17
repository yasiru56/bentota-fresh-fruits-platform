import type { FastifyInstance } from "fastify";

/**
 * Product photos: GET /media/products/<product id>/<file>.webp
 * File names are random and never reused, so browsers may cache them for a year.
 */
export async function mediaRoutes(app: FastifyInstance) {
  app.get<{ Params: { "*": string } }>("/media/*", { logLevel: "warn" }, async (request, reply) => {
    const file = await app.deps.storage.get(request.params["*"]);
    if (!file)
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Not found." } });
    return reply
      .header("Content-Type", file.contentType)
      .header("Content-Length", file.size)
      .header("Cache-Control", "public, max-age=31536000, immutable")
      .send(file.body);
  });
}
