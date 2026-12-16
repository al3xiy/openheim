import { defineConfig } from "@playwright/test"

/**
 * E2E tests run against a local dev server (pnpm dev on port 3000; an
 * already-running dev server for this repo is reused) using the
 * shared Neon DB from .env. They are read-only except for:
 * - one deliberately wrong passcode attempt on /unlock, and
 * - the Appearance test, which switches theme and restores the original.
 * Authenticated specs need either E2E_PASSCODE (logs in through /unlock)
 * or E2E_SESSION_COOKIE (an openheim_pass session token for this DB);
 * without one they skip. Never point these at production by changing
 * baseURL without understanding the theme test writes settings.theme.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  // Theme switching mutates the shared settings row, and authenticated
  // pages poll a live run — keep tests serial and predictable.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    viewport: { width: 1280, height: 800 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "pnpm dev -p 3000",
    url: "http://localhost:3000/unlock",
    reuseExistingServer: true,
    timeout: 180_000,
  },
})
