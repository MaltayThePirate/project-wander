import { defineConfig, devices } from "@playwright/test";

const API_PORT = process.env.E2E_API_PORT || "3002";
const WEB_PORT = process.env.E2E_WEB_PORT || "3003";
const API_URL = `http://localhost:${API_PORT}`;
const WEB_URL = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: "./e2e/tests",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: WEB_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: `RAILS_ENV=test bundle exec rails server -p ${API_PORT}`,
      cwd: "./tripsapi",
      url: `${API_URL}/up`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: `npm run dev -- -p ${WEB_PORT}`,
      cwd: "./webui",
      env: {
        ...process.env,
        API_URL,
        NEXT_PUBLIC_API_URL: API_URL,
        NEXT_DIST_DIR: ".next-e2e",
      },
      url: `${WEB_URL}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
