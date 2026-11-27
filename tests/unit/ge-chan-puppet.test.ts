import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { evaluatePuppetPose, type GeChanPuppetManifest } from "@/components/express/world/stage/ge-chan-puppet";
import type { GeChanClip } from "@/lib/express/world/ge-chan-pose";

const CLIPS: readonly GeChanClip[] = ["idle", "hop", "cheer", "wave", "worried", "talk"];
const REQUIRED_PARTS = [
  "leg_r",
  "leg_l",
  "arm_r_brush",
  "arm_l",
  "torso_skirt",
  "charm",
  "sprout_l",
  "sprout_r",
  "head_base",
  "bangs_front",
] as const;

describe("ge-chan-puppet", () => {
  it("ships a valid 10-part puppet manifest referencing packed WebP and face atlas", () => {
    const raw = readFileSync(join(process.cwd(), "public/world/cast/ge-chan-puppet.json"), "utf8");
    const manifest = JSON.parse(raw) as GeChanPuppetManifest;
    expect(manifest.image).toBe("/world/cast/ge-chan-puppet.webp");
    expect(manifest.faceAtlas).toBe("/world/models/ge-chan-face-atlas.png");
    expect(manifest.atlasWidth).toBeGreaterThan(0);
    expect(manifest.atlasHeight).toBeGreaterThan(0);
    for (const part of REQUIRED_PARTS) {
      const spec = manifest.parts[part];
      expect(spec, `missing part ${part}`).toBeDefined();
      expect(spec.atlas[2]).toBeGreaterThan(0);
      expect(spec.atlas[3]).toBeGreaterThan(0);
      expect(spec.refBbox[2]).toBeGreaterThan(spec.refBbox[0]);
      expect(spec.refBbox[3]).toBeGreaterThan(spec.refBbox[1]);
    }
  });

  it("evaluates finite, volume-preserving poses across all 6 clips and motion modes", () => {
    for (const clip of CLIPS) {
      for (const animated of [false, true]) {
        for (const t of [0, 0.35, 1.1, 3.8]) {
          const pose = evaluatePuppetPose(clip, t, animated);
          for (const value of Object.values(pose)) {
            expect(Number.isFinite(value)).toBe(true);
          }
          expect(pose.rootScaleX).toBeGreaterThan(0.85);
          expect(pose.rootScaleX).toBeLessThan(1.15);
          expect(pose.rootScaleY).toBeGreaterThan(0.85);
          expect(pose.rootScaleY).toBeLessThan(1.15);
        }
      }
    }
  });

  it("gives distinct expressive silhouettes for cheer, wave, worried, and idle", () => {
    const idle = evaluatePuppetPose("idle", 0.8, true);
    const cheer = evaluatePuppetPose("cheer", 0.3, true);
    const wave = evaluatePuppetPose("wave", 0.4, true);
    const worried = evaluatePuppetPose("worried", 0.4, true);

    // Cheer lifts both arms high and perks sprouts up.
    expect(cheer.armRRot).toBeLessThan(-0.7);
    expect(cheer.armLRot).toBeGreaterThan(0.7);
    expect(cheer.rootY).toBeGreaterThan(0.04);

    // Wave lifts the left arm higher than idle while keeping feet planted.
    expect(wave.armLRot).toBeGreaterThan(0.8);
    expect(wave.rootY).toBe(0);

    // Worried droops both leaf sprouts outward relative to idle.
    expect(worried.sproutLRot).toBeGreaterThan(idle.sproutLRot + 0.15);
    expect(worried.sproutRRot).toBeLessThan(idle.sproutRRot - 0.15);
  });
});
