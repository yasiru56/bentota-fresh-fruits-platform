import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Off on purpose: with Next 16.4.6, Partial Prefetching made the first
  // client navigation to a pre-built product page (after a server start or
  // cache refresh) get an empty 404, which crashed to the error page.
  // Re-test when upgrading Next.js before switching it back on.
  partialPrefetching: false,
  images: {
    // Product photos come from /media/... on this same server (proxied from the API).
    formats: ["image/avif", "image/webp"],
  },
  experimental: {
    // Photo uploads go through a Server Action (photos are resized to ~1600 px first).
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
