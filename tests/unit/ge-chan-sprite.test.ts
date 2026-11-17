import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { geChanInner, geChanSvgDocument } from "@/components/express/world/art/ge-chan/parts";

const parts = [
  "shadow", "body", "neck", "outfit", "arm-left", "arm-right", "hand-left", "hand-right",
  "hair-back", "head", "face", "eyes", "eyelids", "brows", "mouth", "blush", "hair-front",
  "ear-left", "ear-right", "prop", "seal-charm",
];

describe("Ge-chan sprite", () => {
  it("names every part the animations and later moods depend on", () => {
    const markup = geChanInner("paper", "rim");
    for (const part of parts) expect(markup, part).toContain(`data-part="${part}"`);
  });

  it("keeps the shadow outside the floating figure, and the rim only on night grounds", () => {
    const paper = geChanInner("paper", "rim");
    expect(paper.indexOf('data-part="shadow"')).toBeLessThan(paper.indexOf('data-part="float"'));
    expect(paper).not.toContain("<filter");
    expect(geChanInner("night", "rim")).toContain('filter="url(#rim)"');
  });

  it("carries no ids of its own, so several sprites can share a page", () => {
    expect(geChanInner("paper", "rim")).not.toMatch(/\sid="/);
  });

  it("matches the static exports in public/sprites/ge-chan (run npm run sprites:export)", () => {
    for (const [file, ground] of [["ge-chan-neutral.svg", "paper"], ["ge-chan-neutral-night.svg", "night"]] as const) {
      const exported = readFileSync(resolve(process.cwd(), "public/sprites/ge-chan", file), "utf8");
      expect(exported, file).toBe(geChanSvgDocument(ground));
    }
  });
});
