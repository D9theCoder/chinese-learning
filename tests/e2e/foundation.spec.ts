import { expect, test } from "@playwright/test";

test("private corpus API serves validated Lesson 4 and rejects invalid lookups", async ({
  request,
}) => {
  const health = await request.get("/api/health");
  expect(health.ok()).toBe(true);
  expect((await health.json()).lessons).toBe(15);
  const lesson = await request.get("/api/corpus/lessons/4");
  expect(lesson.headers()["cache-control"]).toBe("private, no-store");
  const payload = await lesson.json();
  expect(payload.data.id).toBe("dc2-ec1-l04");
  expect(payload.data.sections.length).toBe(15);
  expect(payload.coverage.extraction_status).toBe("completed");
  expect((await request.get("/api/corpus/lessons/16")).status()).toBe(404);
  expect((await request.get("/api/corpus/search?limit=100")).status()).toBe(
    400,
  );
  expect(
    (
      await request.get("/api/health", { headers: { host: "example.invalid" } })
    ).status(),
  ).toBe(403);
  const appendix = await request.get("/api/corpus/appendices/dc2-ec1-app-lp01");
  expect((await appendix.json()).coverage.completeness).toBe("partial");
  const characters = await request.get("/api/corpus/characters");
  expect(characters.ok()).toBe(true);
  const characterPayload = await characters.json();
  expect(characterPayload.coverage.returned).toBeGreaterThan(400);
  expect(characterPayload.data.length).toBe(characterPayload.coverage.returned);
});

test("Express grammar search resolves printed pinyin and source English titles", async ({ request }) => {
  const pinyin = await request.get("/api/corpus/express/grammar?book=dc2-ec1&category=word&q=nin+hao&language=pinyin");
  expect(pinyin.ok()).toBe(true);
  expect(pinyin.headers()["cache-control"]).toBe("private, no-store");
  expect((await pinyin.json()).data.entries.map((entry: { record: { id: string } }) => entry.record.id))
    .toContain("dc2-ec1-l01-g01");
  const english = await request.get("/api/corpus/express/grammar?book=dc2-ec1&category=sentence&q=S%2BV%2BO&language=english");
  expect(english.ok()).toBe(true);
  expect((await english.json()).data.entries.map((entry: { record: { id: string } }) => entry.record.id))
    .toContain("dc2-ec1-l04-g01");
});
