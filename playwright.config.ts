import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: "http://127.0.0.1:3000", trace: "retain-on-failure" },
  projects: [
    { name: "api", testMatch: /foundation\.spec\.ts/ },
    {
      name: "mobile-chromium",
      testMatch: /mobile.*\.spec\.ts/,
      use: { ...devices["Pixel 7"] },
    },
    // Safari validation is optional for the current Chromium-only use case.
    ...(process.env.PLAYWRIGHT_WEBKIT === "1"
      ? [{
          name: "mobile-webkit",
          testMatch: /mobile.*\.spec\.ts/,
          use: { ...devices["iPhone 13"] },
        }]
      : []),
  ],
  webServer: {
    command: "npm run start",
    url: "http://127.0.0.1:3000/api/health",
    reuseExistingServer: false,
    timeout: 60000,
  },
});
