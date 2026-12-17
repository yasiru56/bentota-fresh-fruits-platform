import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

/** robots.txt (plan v3 §12.10): keep private pages out of search engines. */
export default function robots(): MetadataRoute.Robots {
  const base = env.siteUrl.replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/checkout", "/order", "/api/"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
