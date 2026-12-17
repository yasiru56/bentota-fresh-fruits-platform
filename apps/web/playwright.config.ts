import { defineConfig, devices } from "@playwright/test";

// Load the seed admin login and DATABASE_URL (for test clean-up).
try {
  process.loadEnvFile(".env.local");
} catch {
  // CI sets these as environment variables instead.
}

const PORT = 3100;

/**
 * E2E tests (plan v3 §21): desktop Chrome and mobile Safari (WebKit) in CI.
 * Firefox and real phones are checked by hand before each release.
 * Runs against a production build. The API must be running (API_URL) on a
 * freshly seeded database.
 */
export default defineConfig({
  testDir: "tests/e2e",
  // One worker: admin tests change shared data (settings, products).
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // First requests after a server start (login, dashboard) can take a few seconds.
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-safari", use: { ...devices["iPhone 15"] } },
  ],
  webServer: {
    command: `npm run build && npm run start -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
});
