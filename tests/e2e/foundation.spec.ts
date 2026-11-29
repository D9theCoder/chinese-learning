import { expect, test } from "@playwright/test";

test("private corpus API serves validated source records and rejects invalid lookups", async ({
  request,
}) => {
  const health = await request.get("/api/health");
  expect(health.ok()).toBe(true);
  expect((await health.json()).lessons).toBe(15);
  const item = await request.get("/api/corpus/items/dc2-ec1-l04-v003");
  expect(item.headers()["cache-control"]).toBe("private, no-store");
  const payload = await item.json();
  expect(payload.data.id).toBe("dc2-ec1-l04-v003");
  expect(payload.data.hanzi).toBe("学习");
  expect(payload.data.verification.status).toBe("human_verified");
  expect((await request.get("/api/corpus/items/dc2-ec1-l16-v001")).status()).toBe(404);
  expect((await request.get("/api/corpus/items/not-a-record")).status()).toBe(400);
  expect((await request.get("/api/corpus/search?limit=100")).status()).toBe(
    400,
  );
  expect(
    (
      await request.get("/api/health", { headers: { host: "example.invalid" } })
    ).status(),
  ).toBe(403);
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

test("Express world API lists planets and serves authored and locked regions", async ({ request }) => {
  const planets = await request.get("/api/corpus/express/planets");
  expect(planets.status()).toBe(200);
  const list = (await planets.json()).data.planets as { id: string; status: string; regions: unknown[] }[];
  expect(list[0]).toMatchObject({ id: "hsk-1", status: "published" });
  expect(list[0].regions).toHaveLength(15);
  expect(list.slice(1).map((planet) => planet.status)).toEqual(["preview", "preview", "preview", "preview", "locked"]);
  expect(list.slice(1).every((planet) => planet.regions.length === 0)).toBe(true);

  const authored = await request.get("/api/corpus/express/regions/hsk-1/r01");
  expect(authored.status()).toBe(200);
  expect(authored.headers()["cache-control"]).toBe("private, no-store");
  const region = (await authored.json()).data;
  expect(region.status).toBe("authored");
  expect(region.content.origin).toBe("authored");
  expect(region.words["dc2-ec1-l01-v001"]).toMatchObject({ hanzi: "你", pinyin: "nǐ" });
  expect(region.cast[0].id).toBe("ge-chan");

  // Every HSK 1 region is authored now; the coming-soon status is covered by unit tests.
  const last = await request.get("/api/corpus/express/regions/hsk-1/r15");
  expect(last.status()).toBe(200);
  expect((await last.json()).data).toMatchObject({ status: "authored" });

  expect((await request.get("/api/corpus/express/regions/hsk-2/r01")).status()).toBe(403);
  expect((await request.get("/api/corpus/express/regions/hsk-1/r16")).status()).toBe(404);
  expect((await request.get("/api/corpus/express/regions/hsk-1/1")).status()).toBe(404);
});
