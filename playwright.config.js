import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,  // deterministic ordering; each test gets a fresh context
  use: {
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: "python3 scripts/devserver.py 4173 .",
    port: 4173,
    reuseExistingServer: !process.env.CI,
    timeout: 15000,
  },
});
