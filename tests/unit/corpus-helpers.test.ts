import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { memoize, resolveInsideRoot } from "@/lib/corpus/helpers";
import { stableJson } from "@/lib/corpus/stable-json";

describe("shared corpus helpers", () => {
  it("memoizes pending loads per key and evicts failures", async () => {
    const cache = new Map<string, Promise<string>>();
    let calls = 0;
    const load = async () => {
      calls += 1;
      return "value";
    };
    const [first, second] = await Promise.all([
      memoize(cache, "key", load),
      memoize(cache, "key", load),
    ]);
    expect(first).toBe("value");
    expect(second).toBe("value");
    expect(calls).toBe(1);

    const failing = vi.fn()
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockResolvedValueOnce("repaired");
    await expect(memoize(cache, "retry", failing)).rejects.toThrow("unavailable");
    expect(await memoize(cache, "retry", failing)).toBe("repaired");
    expect(failing).toHaveBeenCalledTimes(2);
  });

  it("serializes JSON-derived values with sorted keys, byte-for-byte", () => {
    expect(stableJson(null)).toBe("null");
    expect(stableJson(true)).toBe("true");
    expect(stableJson(1.5)).toBe("1.5");
    expect(stableJson("学习")).toBe(JSON.stringify("学习"));
    expect(stableJson(undefined)).toBe("undefined");
    expect(stableJson([1, { b: 2, a: [null, false] }, "x"]))
      .toBe('[1,{"a":[null,false],"b":2},"x"]');
    expect(stableJson({ z: { b: 1, a: 2 }, a: [] })).toBe('{"a":[],"z":{"a":2,"b":1}}');
  });

  describe("path resolution", () => {
    let root: string;
    let outsideFile: string;
    beforeAll(async () => {
      root = await realpath(await mkdtemp(join(tmpdir(), "corpus-helper-")));
      await writeFile(join(root, "file.json"), "{}");
      outsideFile = join(root, "..", "corpus-helper-outside.json");
      await writeFile(outsideFile, "{}");
    });
    afterAll(async () => {
      await rm(outsideFile, { force: true });
      await rm(root, { recursive: true, force: true });
    });

    it("resolves a relative path inside the root", async () => {
      expect(await resolveInsideRoot(root, "file.json", "outside")).toBe(join(root, "file.json"));
    });

    it("rejects absolute paths and escapes", async () => {
      await expect(resolveInsideRoot(root, "/etc/passwd", "outside"))
        .rejects.toThrow("Corpus paths must be relative");
      await expect(resolveInsideRoot(root, "../corpus-helper-outside.json", "outside"))
        .rejects.toThrow("outside");
    });
  });
});
