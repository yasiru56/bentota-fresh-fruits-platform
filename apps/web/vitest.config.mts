import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    // Database tests read Supabase keys from .env.local (or CI env vars).
    env: loadEnv("development", process.cwd(), ""),
    coverage: {
      include: ["src/lib/**"],
    },
  },
});
