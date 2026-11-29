import { describe, expect, it } from "vitest";
import { paintedPlanets } from "@/lib/express/world/art";
import planetFile from "@/lib/express/world/planets.json";
import { previewChapter, previewChapters, previewProgress, PREVIEW_LEVELS } from "@/lib/express/world/preview";

describe("preview planets", () => {
  const previews = planetFile.planets.filter((planet) => planet.status === "preview");

  it("gives each one 15 chapters with their own names and bosses, and painted art", () => {
    expect(previews.map((planet) => planet.id)).toEqual(["hsk-2", "hsk-3", "hsk-4", "hsk-5"]);
    for (const planet of previews) {
      const chapters = previewChapters(planet.id);
      expect(chapters).toHaveLength(15);
      expect(new Set(chapters.map((chapter) => chapter.title)).size).toBe(15);
      expect(new Set(chapters.map((chapter) => chapter.boss)).size).toBe(15);
      expect(paintedPlanets.has(planet.id)).toBe(true);
    }
    expect(previewChapter("hsk-2", 16)).toBeNull();
    expect(previewChapters("hsk-1")).toEqual([]);
  });

  it("lays a chapter as six levels, one shadow duel and the boss, nothing done", () => {
    const { nodes, cleared } = previewProgress("hsk-3", 2);
    expect(cleared).toBe(false);
    expect(nodes.map((view) => view.node.kind)).toEqual(["level", "level", "level", "assessment", "level", "level", "level", "boss"]);
    expect(nodes.filter((view) => view.node.kind === "level")).toHaveLength(PREVIEW_LEVELS);
  });
});
