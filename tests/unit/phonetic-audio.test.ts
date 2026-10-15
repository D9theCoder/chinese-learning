import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { phoneticSample } from "@/lib/phonetics/samples";
import { createRecordedAudio, type RecordingState } from "@/lib/phonetics/recorded-audio";
import manifest from "@/lib/phonetics/audio-manifest.json";

describe("recorded phonetic examples", () => {
  it("covers every mounted initial/final without changing printed pinyin or IPA", async () => {
    let count = 0;
    const inventory = new Set(manifest.files.map((file) => file.clip));
    function inspect(value: unknown) {
      if (Array.isArray(value)) { value.forEach(inspect); return; }
      if (value === null || typeof value !== "object") return;
      for (const [key, child] of Object.entries(value)) {
        if (key === "initials" || key === "finals") {
          for (const printed of child as string[]) {
            const sample = phoneticSample(key, printed);
            expect(sample, printed).toBeDefined();
            expect(inventory.has(sample!.clip), printed).toBe(true);
            count++;
          }
        } else inspect(child);
      }
    }
    for (const lesson of [1, 2, 3]) {
      const source = await readFile(`books/dc2-ec1/lessons/l0${lesson}.json`, "utf8");
      const value = JSON.parse(source);
      const before = JSON.stringify(value);
      inspect(value);
      expect(JSON.stringify(value)).toBe(before);
    }
    expect(count).toBe(56);
    expect(phoneticSample("finals", "uei(ui) [uei]")?.pinyin).toBe("wēi");
    expect(phoneticSample("finals", "ün [yn]")?.pinyin).toBe("yūn");
    expect(phoneticSample("pinyin", "zh [tʂ]")).toBeUndefined();
    expect(phoneticSample("initials", "unknown [x]")).toBeUndefined();
  });

  it("ships exactly the pinned recording bytes in the inventory", async () => {
    expect(manifest.license).toBe("Unlicense");
    expect(manifest.files).toHaveLength(55);
    for (const file of manifest.files) {
      const bytes = await readFile(`public/phonetics/${file.clip}.mp3`);
      expect(bytes.byteLength).toBe(file.bytes);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(file.sha256);
    }
  });

  it("loads only on play, stops previous audio, ignores stale failures, and disposes", async () => {
    const media: HTMLAudioElement[] = [];
    let rejectFirst: (error: Error) => void = () => {};
    const create = vi.fn(() => {
      const item = { play: vi.fn(() => media.length === 1 ? new Promise<void>((_resolve, reject) => { rejectFirst = reject; }) : Promise.resolve()), pause: vi.fn(), load: vi.fn(), removeAttribute: vi.fn(), onended: null, onerror: null } as unknown as HTMLAudioElement;
      media.push(item);
      return item;
    });
    const states: RecordingState[] = [];
    const adapter = createRecordedAudio(create, (state) => states.push(state));
    expect(create).not.toHaveBeenCalled();
    adapter.play("zh", "/phonetics/zhi1.mp3");
    const staleEnd = media[0].onended;
    adapter.play("j", "/phonetics/ji1.mp3");
    expect(media[0].pause).toHaveBeenCalled();
    rejectFirst(new Error("late rejection"));
    await Promise.resolve();
    staleEnd?.call(media[0], new Event("ended"));
    expect(states.at(-1)?.active).toBe("j");
    adapter.play("j", "/phonetics/ji1.mp3");
    expect(states.at(-1)?.active).toBeNull();
    adapter.play("ua", "/phonetics/wa1.mp3");
    adapter.dispose();
    expect(media[2].pause).toHaveBeenCalled();
    expect(states.at(-1)?.active).toBeNull();
  });

  it("reports a rejected playback and allows retry", async () => {
    const audio = { play: vi.fn().mockRejectedValueOnce(new Error("blocked")).mockResolvedValue(undefined), pause: vi.fn(), load: vi.fn(), removeAttribute: vi.fn(), onended: null, onerror: null } as unknown as HTMLAudioElement;
    const states: RecordingState[] = [];
    const adapter = createRecordedAudio(() => audio, (state) => states.push(state));
    adapter.play("zh", "/phonetics/zhi1.mp3");
    await Promise.resolve();
    expect(states.at(-1)?.error).toContain("try again");
    adapter.play("zh", "/phonetics/zhi1.mp3");
    expect(states.at(-1)).toEqual({ active: "zh", error: "" });
    adapter.dispose();
  });
});
