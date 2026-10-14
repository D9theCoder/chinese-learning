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
