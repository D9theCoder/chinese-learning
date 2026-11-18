import { expect, test, type Page } from "@playwright/test";

const apiKey = "sk-e2e-never-shown-123456";

// The tutor ships disabled; these run only against a build that opts in.
test.skip(process.env.NEXT_PUBLIC_TUTOR_ENABLED !== "true", "The AI tutor is disabled in this build.");

function sse(events: unknown[]) {
  return events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("");
}

async function connectProvider(page: Page) {
  await page.route("**/api/tutor/models", (route) =>
    route.fulfill({ json: { models: [{ id: "gpt-5.5", label: "GPT-5.5" }, { id: "gpt-5.4-mini" }] } }),
  );
  await page.goto("/settings?section=tutor");
  await page.getByRole("button", { name: "Add an API provider" }).click();
  await page.getByLabel("Endpoint URL").fill("https://api.example.com/v1");
  await page.getByLabel("API key").fill(apiKey);
  await page.getByRole("button", { name: "Save and fetch models" }).click();
  await expect(page.getByText(/Encrypted credential [0-9a-f]{8}, 2 models shown/)).toBeVisible();
}

test("tutor API refuses foreign requests and never returns keys", async ({ request, baseURL }) => {
  const foreign = await request.post("/api/tutor/chat", { data: {} });
  expect(foreign.status()).toBe(403);
  const sealed = await request.post("/api/tutor/credentials", {
    headers: { "x-tutor-client": "1", origin: new URL(baseURL!).origin },
    data: { protocol: "anthropic", baseUrl: "https://api.anthropic.com", apiKey },
  });
  expect(sealed.status()).toBe(200);
  const text = await sealed.text();
  expect(text).not.toContain(apiKey);
  expect(JSON.parse(text).credential).toMatch(/^v1\./);
});

test("a learner connects a provider and gets a streamed answer with reasoning", async ({ page }, testInfo) => {
  await connectProvider(page);
  const html = await page.content();
  expect(html).not.toContain(apiKey);
  const stored = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const open = indexedDB.open("chinese-learning-tutor");
        open.onsuccess = () => {
          const read = open.result.transaction("providers").objectStore("providers").getAll();
          read.onsuccess = () => resolve(JSON.stringify(read.result));
        };
      }),
  );
  expect(stored).not.toContain(apiKey);
  expect(stored).toContain('"credential":"v1.');

  let chatBody = "";
  await page.route("**/api/tutor/chat", async (route) => {
    chatBody = route.request().postData() ?? "";
    await route.fulfill({
      headers: { "content-type": "text/event-stream" },
      body: sse([
        { type: "reasoning", kind: "raw", delta: "The learner asks about 了 and 过." },
        { type: "text", delta: "## 了 vs 过\n\n| Particle | Use |\n|---|---|\n| 了 (le) | change or completion |\n| 过 (guo) | past experience |\n\n" },
        { type: "text", delta: "我去过北京。(Wǒ qùguo Běijīng.) I have been to Beijing." },
        { type: "done", stopReason: "completed" },
      ]),
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Open the Chinese tutor" }).click();
  const panel = page.getByRole("complementary", { name: "Chinese tutor" });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("combobox", { name: "Model" })).toContainText("GPT-5.5");
  await panel.getByRole("combobox", { name: "Reasoning effort" }).click();
  await page.getByRole("option", { name: "High", exact: true }).click();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==", "base64");
  await panel.locator('input[type="file"]').setInputFiles({ name: "homework.png", mimeType: "image/png", buffer: png });
  await expect(panel.getByRole("img", { name: "Attached image 1" })).toBeVisible();
  await panel.getByRole("textbox", { name: "Message the tutor" }).fill("When do I use 了 and 过?");
  await panel.getByRole("button", { name: "Send" }).click();

  await expect(panel.getByRole("cell", { name: "past experience" })).toBeVisible();
  await expect(panel.getByText("Raw reasoning")).toBeVisible();
  const body = JSON.parse(chatBody);
  expect(body).toMatchObject({ model: "gpt-5.5", effort: "high" });
  expect(body.messages[0].parts[0]).toMatchObject({ type: "image", mediaType: "image/jpeg" });
  expect(chatBody).not.toContain(apiKey);

  const box = await panel.boundingBox();
  const viewport = page.viewportSize()!;
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await panel.evaluate((node) => node.scrollWidth <= node.clientWidth && node.scrollLeft === 0)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("tutor-mobile.png") });

  await panel.getByRole("button", { name: "Close the tutor" }).click();
  await expect(panel).toBeHidden();
  await page.getByRole("button", { name: "Open the Chinese tutor" }).click();
  await expect(panel.getByText("I have been to Beijing.", { exact: false })).toBeVisible();
});

test("on a wide screen the tutor floats or docks beside the page", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 820 });
  await connectProvider(page);
  await page.goto("/lessons");
  const main = page.locator("main");
  const before = (await main.boundingBox())!.width;
  await page.getByRole("button", { name: "Open the Chinese tutor" }).click();
  const panel = page.getByRole("complementary", { name: "Chinese tutor" });
  await expect(panel).toBeVisible();
  const floating = (await panel.boundingBox())!;
  expect(floating.width).toBeLessThanOrEqual(460);
  expect(floating.x + floating.width).toBeLessThanOrEqual(1280);
  await expect(panel.getByRole("button", { name: "Explain this page's grammar" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("tutor-float.png") });

  await panel.getByRole("button", { name: "Dock the tutor beside the page" }).click();
  await expect(panel).toHaveAttribute("data-layout", "dock");
  await expect.poll(async () => (await main.boundingBox())!.width).toBeLessThan(before);
  await expect.poll(async () => Math.round((await panel.boundingBox())!.x + (await panel.boundingBox())!.width)).toBe(1280);
  const docked = (await panel.boundingBox())!;
  expect((await main.boundingBox())!.x + (await main.boundingBox())!.width).toBeLessThanOrEqual(docked.x + 1);
  await page.screenshot({ path: testInfo.outputPath("tutor-dock.png") });
  await panel.getByRole("button", { name: "Float the tutor window" }).click();
  await expect(panel).toHaveAttribute("data-layout", "float");
});

test("the tutor seal stays clear of the lesson section map", async ({ page }) => {
  await page.goto("/lessons/1");
  const map = page.getByRole("button", { name: "Open section map" });
  const seal = page.getByRole("button", { name: "Open the Chinese tutor" });
  await expect(map).toBeVisible();
  await expect(seal).toBeVisible();
  const a = (await map.boundingBox())!;
  const b = (await seal.boundingBox())!;
  const overlaps = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  expect(overlaps).toBe(false);
  await map.click();
});
