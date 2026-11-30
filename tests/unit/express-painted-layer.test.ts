import type { WebGLRenderer } from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPaintedDiorama } from "@/components/express/world/stage/painted/layer";
import { clearDiorama, dioramaFailed, dioramaLoader, setDiorama, type DioramaSpec } from "@/components/express/world/stage/planet-anchors";

const art = vi.hoisted(() => ({ host: vi.fn(), pack: vi.fn() }));

vi.mock("@/components/express/world/stage/painted/pixi-host", () => ({ paintedHost: art.host }));
vi.mock("@/components/express/world/stage/painted/ge-chan", () => ({ createGeChan: async () => ({ destroy() {} }) }));
vi.mock("@/components/express/world/stage/painted/brushes", () => ({ createBrushes: () => ({ destroy() {} }) }));
vi.mock("@/components/express/world/stage/painted/assets", () => ({ loadTrailPack: art.pack, loadMapPack: art.pack, unloadPack: () => {} }));

// A screen that cannot be painted draws itself flat: there is no other art to fall back to.
const screen = (planetId: string) => ({ planetId, regionKey: `${planetId}-r01`, element: {} as HTMLElement }) as DioramaSpec;
const layer = () => createPaintedDiorama({} as WebGLRenderer, {} as HTMLCanvasElement, () => {});
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("a painted screen that cannot be painted", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    art.host.mockReset().mockResolvedValue({ run: (work: () => unknown) => work() });
    art.pack.mockReset().mockRejectedValue(new Error("offline"));
  });

  it("asks for art that will not load once, then rests", async () => {
    const painted = layer();
    const trail = screen("hsk-2");
    setDiorama(trail);
    painted.measure();
    await settled();
    painted.measure();
    await settled();
    expect(art.pack).toHaveBeenCalledTimes(1);
    expect(dioramaFailed("hsk-2")).toBe(true);
    expect(painted.active()).toBe(false);
    clearDiorama(trail.element);
  });

  it("flattens later worlds too when the renderer would not start", async () => {
    art.host.mockRejectedValue(new Error("no WebGL"));
    const first = screen("hsk-3");
    setDiorama(first);
    const painted = layer();
    await settled();
    expect(dioramaFailed("hsk-3")).toBe(true);

    const later = screen("hsk-4");
    setDiorama(later);
    painted.measure();
    expect(dioramaFailed("hsk-4")).toBe(true);
    expect(painted.active()).toBe(false);
    expect(art.pack).not.toHaveBeenCalled();
    clearDiorama(later.element);
  });

  it("flattens HSK 1 like any other world", async () => {
    const painted = layer();
    const trail = screen("hsk-1");
    setDiorama(trail);
    painted.measure();
    await settled();
    expect(dioramaFailed("hsk-1")).toBe(true);
    expect(painted.active()).toBe(false);
    clearDiorama(trail.element);
  });
});

describe("the painted code that cannot be fetched", () => {
  it("is asked for once, then every screen that asks is drawn flat", async () => {
    const load = vi.fn().mockRejectedValue(new Error("ChunkLoadError"));
    const ensure = dioramaLoader(load);
    ensure();
    expect(load).not.toHaveBeenCalled();

    const first = screen("hsk-5");
    setDiorama(first);
    ensure();
    ensure();
    await settled();
    expect(load).toHaveBeenCalledTimes(1);
    expect(dioramaFailed("hsk-5")).toBe(true);
    clearDiorama(first.element);

    const later = screen("hsk-6");
    setDiorama(later);
    ensure();
    expect(dioramaFailed("hsk-6")).toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
    clearDiorama(later.element);
  });
});
