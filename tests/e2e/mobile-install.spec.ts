import { expect, test, type Page } from "@playwright/test";

// Intercept the manifest before a service worker can serve it from cache.
test.use({ serviceWorkers: "block" });

async function expectInstallable(page: Page) {
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Page.getAppManifest");
    const { installabilityErrors } = await session.send("Page.getInstallabilityErrors");
    expect(installabilityErrors).toEqual([]);
  } finally {
    await session.detach();
  }
}

test("installation metadata works with deployment authentication and after it is disabled", async ({
  page, context, baseURL, browserName,
}) => {
  test.skip(browserName !== "chromium", "Chromium provides native installability diagnostics.");
  let authenticationRequired = true;
  await context.addCookies([{
    name: "deployment-session",
    value: "signed-in",
    url: baseURL!,
    httpOnly: true,
    sameSite: "Lax",
  }]);
  await page.route("**/manifest.webmanifest", async (route) => {
    const cookies = await route.request().headerValue("cookie");
    if (authenticationRequired && !cookies?.split("; ").includes("deployment-session=signed-in")) {
      await route.fulfill({ status: 401, contentType: "text/html", body: "Sign in required" });
      return;
    }
    await route.continue();
  });

  const protectedManifest = page.waitForResponse("**/manifest.webmanifest");
  await page.goto("/settings?section=data");
  await expectInstallable(page);
  expect((await protectedManifest).status()).toBe(200);

  authenticationRequired = false;
  await context.clearCookies();
  const publicManifest = page.waitForResponse("**/manifest.webmanifest");
  await page.reload();
  await expectInstallable(page);
  expect((await publicManifest).status()).toBe(200);
});
