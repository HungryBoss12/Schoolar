import { defineConfig } from "@playwright/test";

// Browser-only checks. No database setup or privileged service credentials.
export default defineConfig({
  testDir: ".",
  testMatch: ["e2e/landing.spec.ts", "ui-tests/**/*.spec.mjs"],
  timeout: 90_000,
  fullyParallel: true,
  workers: 3,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3193",
    browserName: "chromium",
    headless: true,
  },
  webServer: {
    command: "node scripts/e2e-server.mjs",
    url: "http://127.0.0.1:3193",
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
