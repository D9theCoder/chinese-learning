import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { loadCuration } from "@/lib/express/catalog.server";

describe("Express curation loading", () => {
  let appRoot: string;
  beforeEach(async () => { appRoot = await mkdtemp(join(tmpdir(), "express-curation-")); });
  afterEach(async () => { await rm(appRoot, { recursive: true, force: true }); });

  it("falls back to English only when the curation file is absent", async () => {
    expect(await loadCuration(appRoot, "id")).toEqual({});
  });

  it("raises a corrupt curation file instead of serving English", async () => {
    await mkdir(join(appRoot, "lib/express/curation"), { recursive: true });
    await writeFile(join(appRoot, "lib/express/curation/id.json"), "{ not json");
    await expect(loadCuration(appRoot, "id")).rejects.toBeInstanceOf(SyntaxError);
  });

  it("reads a reviewed curation file", async () => {
    await mkdir(join(appRoot, "lib/express/curation"), { recursive: true });
    await writeFile(
      join(appRoot, "lib/express/curation/id.json"),
      JSON.stringify({ "course/x/title": "Kursus" }),
    );
    expect(await loadCuration(appRoot, "id")).toEqual({ "course/x/title": "Kursus" });
  });
});
