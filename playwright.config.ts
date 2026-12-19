import { defineConfig, devices } from "@playwright/test";

const API_PORT = 8100;
const WEB_PORT = 5180;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  // A stray test.only would quietly skip the rest, so it fails the run instead.
  forbidOnly: true,
  retries: 0,
  // On CI, also an HTML report with the traces of failed tests, which the workflow uploads when the run fails.
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    trace: "retain-on-failure",
    viewport: { width: 1440, height: 900 },
    locale: "en-GB",
  },
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  webServer: [
    {
      command: `uv run python -m backend.seed && uv run uvicorn backend.local:app --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: { ACCOUNTABLE_DB: "e2e/.data/e2e.db" },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // Vite allows one dev server per project unless told otherwise; this one must run beside `npm run dev`.
      command: "npm run dev -w frontend -- --bypass-lock",
      url: `http://127.0.0.1:${WEB_PORT}`,
      env: {
        ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
        ACCOUNTABLE_API_URL: `http://127.0.0.1:${API_PORT}`,
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
