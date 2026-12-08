import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

const deployedFrontend = process.env.CAMPUSHUB_E2E_FRONTEND_URL;
const deployedApi = process.env.CAMPUSHUB_E2E_API_URL;
if (Boolean(deployedFrontend) !== Boolean(deployedApi)) {
  throw new Error(
    "Set both CAMPUSHUB_E2E_FRONTEND_URL and CAMPUSHUB_E2E_API_URL.",
  );
}
if (deployedFrontend && !process.env.CAMPUSHUB_BROWSER_TEST_SECRET) {
  throw new Error("Set CAMPUSHUB_BROWSER_TEST_SECRET for the deployed API.");
}

const browserTestSecret =
  process.env.CAMPUSHUB_BROWSER_TEST_SECRET ?? randomBytes(32).toString("hex");
process.env.CAMPUSHUB_BROWSER_TEST_SECRET = browserTestSecret;

const frontend = deployedFrontend ?? "http://127.0.0.1:5173";

export default defineConfig({
  testDir: "./e2e",
  // The browser projects share the same seeded resources and booking windows.
  workers: 1,
  use: {
    baseURL: frontend,
    timezoneId: "UTC",
    trace: deployedFrontend ? "off" : "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: deployedFrontend
    ? []
    : [
        {
          name: "Express API",
          command: "npm run dev:lab",
          env: { RESERVATION_JWT_SECRET: browserTestSecret },
          url: "http://127.0.0.1:3000/api/v1/health",
          reuseExistingServer: false,
          timeout: 180_000,
          gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
        },
        {
          name: "React frontend",
          command:
            "npm --prefix client run dev -- --host 127.0.0.1 --port 5173 --strictPort",
          url: frontend,
          env: { VITE_API_BASE_URL: "/api/v1" },
          reuseExistingServer: false,
        },
      ],
});
