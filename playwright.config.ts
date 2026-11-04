import { defineConfig, devices } from "@playwright/test";

// Allow production acceptance beside an existing local development server.
const port = process.env.PLAYWRIGHT_PORT ?? "3000";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "api", testMatch: /foundation\.spec\.ts/ },
    {
      name: "mobile-chromium",
      testMatch: /(mobile.*|i18n)\.spec\.ts/,
      use: { ...devices["Pixel 7"] },
    },
    // Safari validation is optional for the current Chromium-only use case.
    ...(process.env.PLAYWRIGHT_WEBKIT === "1"
      ? [{
          name: "mobile-webkit",
          testMatch: /(mobile.*|i18n)\.spec\.ts/,
          use: { ...devices["iPhone 13"] },
        }]
      : []),
  ],
  webServer: {
    command: `npm run start -- --port ${port}`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 60000,
  },
});
