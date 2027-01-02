import { defineConfig, devices } from "@playwright/test";

// The tests write people and payments: only ever into the throw-away database.
if (!/_paths_test(\?|$)/.test(process.env.DATABASE_URL ?? "")) throw new Error("Run these tests with: pnpm test:paths");

/** Run with `pnpm test:paths` (scripts/test-paths.mjs): it makes the test database and starts the site. */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 2,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL,
    timezoneId: "Asia/Kolkata",
    locale: "en-IN",
    screenshot: "only-on-failure",
    trace: "off",
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
