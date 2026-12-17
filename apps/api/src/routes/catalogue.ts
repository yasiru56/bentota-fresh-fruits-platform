import type { FastifyInstance } from "fastify";
import { POLICY_SLUGS, type PolicySlug } from "../domain/settings-schemas.ts";
import { notFound } from "../errors.ts";
import {
  getPolicy,
  getVisibleProduct,
  listDeliveryAreas,
  listVisibleProducts,
  settingsRows,
} from "../services/catalogue.ts";

/** Public shop data. No login needed; only visible rows are returned. */
export async function catalogueRoutes(app: FastifyInstance) {
  const { db } = app.deps;

  app.get("/catalogue/products", async () => ({ products: await listVisibleProducts(db) }));

  app.get<{ Params: { slug: string } }>("/catalogue/products/:slug", async (request) => {
    const product = await getVisibleProduct(db, request.params.slug);
    if (!product) throw notFound("Product not found.");
    return { product };
  });

  app.get("/delivery-areas", async () => ({ areas: await listDeliveryAreas(db) }));

  app.get("/settings", async () => ({ settings: await settingsRows(db) }));

  app.get<{ Params: { slug: string } }>("/policies/:slug", async (request) => {
    const slug = request.params.slug as PolicySlug;
    if (!POLICY_SLUGS.includes(slug)) throw notFound("Policy not found.");
    const policy = await getPolicy(db, slug);
    if (!policy) throw notFound("Policy not found.");
    return { policy };
  });
}
