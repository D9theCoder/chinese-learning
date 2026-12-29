import { describe, expect, it } from "vitest";
import {
  faceAtTime,
  GE_CHAN_ATLAS_UV,
  geChanForClear,
  geChanForPractice,
  isBlinkingAt,
} from "@/lib/express/world/ge-chan-pose";

describe("ge-chan-pose", () => {
  it("scales level-clear clip and expression with stars earned", () => {
    expect(geChanForClear(3)).toEqual({ clip: "cheer", eyes: "eye-happy", mouth: "mouth-open", blink: false });
    expect(geChanForClear(2)).toEqual({ clip: "wave", eyes: "eye-neutral", mouth: "mouth-smile", blink: true });
    expect(geChanForClear(1)).toEqual({ clip: "worried", eyes: "eye-worried", mouth: "mouth-worried", blink: true });
  });

  it("maps practice moods to idle, cheer and worried expressions", () => {
    expect(geChanForPractice("neutral").clip).toBe("idle");
    expect(geChanForPractice("cheer")).toMatchObject({ clip: "cheer", eyes: "eye-happy", mouth: "mouth-open" });
    expect(geChanForPractice("worried")).toMatchObject({ clip: "worried", eyes: "eye-worried", mouth: "mouth-worried" });
  });

  it("blinks deterministically during live motion and holds base face at rest", () => {
    const idle = geChanForPractice("neutral");
    expect(faceAtTime(idle, 0, false)).toEqual({ eyes: "eye-neutral", mouth: "mouth-smile" });
    expect(faceAtTime(idle, 3.0, false)).toEqual({ eyes: "eye-neutral", mouth: "mouth-smile" });
    expect(isBlinkingAt(0)).toBe(false);
    expect(isBlinkingAt(1.2)).toBe(false);
    expect(isBlinkingAt(3.0)).toBe(true);
    expect(faceAtTime(idle, 3.0, true)).toEqual({ eyes: "eye-blink", mouth: "mouth-smile" });
    // Closed happy eyes never blink.
    expect(faceAtTime(geChanForClear(3), 3.0, true)).toEqual({ eyes: "eye-happy", mouth: "mouth-open" });
  });

  it("cycles talk mouths deterministically while animated and holds smile at rest", () => {
    const talk = { clip: "talk", eyes: "eye-neutral", mouth: "mouth-smile", blink: true, talk: true } as const;
    expect(faceAtTime(talk, 0, false)).toEqual({ eyes: "eye-neutral", mouth: "mouth-smile" });
    const samples = [0.05, 0.25, 0.45, 0.65].map((t) => faceAtTime(talk, t, true).mouth);
    expect(new Set(samples).size).toBeGreaterThanOrEqual(3);
  });

  it("defines 0.25x0.25 UV cells for all 9 face atlas expressions", () => {
    expect(Object.keys(GE_CHAN_ATLAS_UV)).toHaveLength(9);
    for (const rect of Object.values(GE_CHAN_ATLAS_UV)) {
      expect(rect.w).toBe(0.25);
      expect(rect.h).toBe(0.25);
    }
  });
});
