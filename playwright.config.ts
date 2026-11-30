import { defineConfig, devices } from "@playwright/test";

// Allow production acceptance beside an existing local development server.
const port = process.env.PLAYWRIGHT_PORT ?? "3000";
const baseURL = `http://127.0.0.1:${port}`;
// The tap-through comparison draws for minutes in software WebGL and starves the tests
// beside it, so it runs after them. Playwright skips it when one of them fails; run it
// alone with: npm run test:e2e -- --project=mobile-chromium-handoff --no-deps
const handoff = /mobile-express-handoff\.spec\.ts/;

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "api", testMatch: /foundation\.spec\.ts/ },
    {
      name: "mobile-chromium",
      testMatch: /(mobile.*|i18n)\.spec\.ts/,
      testIgnore: handoff,
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "mobile-chromium-handoff",
      testMatch: handoff,
      dependencies: ["mobile-chromium"],
      use: { ...devices["Pixel 7"] },
    },
    // Safari validation is optional for the current Chromium-only use case.
    ...(process.env.PLAYWRIGHT_WEBKIT === "1"
      ? [{
          name: "mobile-webkit",
          testMatch: /(mobile.*|i18n)\.spec\.ts/,
          testIgnore: handoff,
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
