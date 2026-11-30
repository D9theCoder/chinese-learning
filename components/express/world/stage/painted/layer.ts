import { Container, RenderTexture, Sprite } from "pixi.js";
import type { WebGLRenderer } from "three";
import type { DioramaLayer } from "../diorama";
import { chapterOf } from "@/lib/express/world/art";
import { hasModels } from "../biomes";
import { currentDiorama, dioramaFailed, markDioramaFailed, type DioramaSpec } from "../planet-anchors";
import { markPaintedFailed, paintedPlanet } from "./art";
import { loadMapPack, loadTrailPack, unloadPack, type MapPack, type TrailPack } from "./assets";
import { createBrushes, type Brushes } from "./brushes";
import { createGeChan } from "./ge-chan";
import { planTrail } from "./layout";
import { buildMapScene, mapStands, type MapPlan } from "./map";
import { paintedHost, type Crop, type PaintedHost } from "./pixi-host";
import { buildScene, type Scene } from "./scene";
import { releaseSoftDot } from "./soft";
import { advanceHop, advanceIgnition, anchorKey, clearedKey, hopDone, hopPose, planHop, planIgnitions, signatureOf, type Hop, type Ignition } from "./state";
import type { PaintedGeChan } from "./types";

/** How many chapters' art stays loaded: the one shown and the last few. */
const KEPT_PACKS = 3;
// The trail swaps layouts at the same width (`Trail.tsx`).
const DESKTOP_QUERY = "(min-width: 1040px)";
/** At the scroller's top the ground dissolves into the sky; standing things only over a short edge. */
const GROUND_FADE = 112;
const EDGE_FADE = 26;
/** The far ground cools into the dusk over this much. */
const DUSK = 280;

type Loaded = { kind: "trail"; pack: TrailPack } | { kind: "map"; pack: MapPack };
/** What every painted screen shares. */
type Core = { host: PaintedHost; brushes: Brushes; geChan: PaintedGeChan };

/** A map draws the world's own sheet; a trail, its chapter's. */
const packKey = (spec: DioramaSpec) => `${spec.planetId}/${spec.map ? "map" : (chapterOf(spec.regionKey) ?? "r01")}`;

type Built = {
  key: string;
  signature: string;
  spec: DioramaSpec;
  scene: Scene;
  stands: readonly { x: number; y: number }[];
  hop: Hop | null;
  ignitions: Ignition[];
  /** The trail's laid-out width this was built for. */
  width: number;
};

const remember = (key: string, value: string) => {
  try {
    const stored = window.localStorage.getItem(key);
    window.localStorage.setItem(key, value);
    return { stored, kept: true };
  } catch {
    return { stored: null, kept: false };
  }
};

/**
 * A region's trail or a planet's map in painted 2.5D, drawn by PixiJS into the stage's canvas.
 * It answers to the same shape as the 3D diorama. The scene is painted into an
 * offscreen picture the size of the trail's scroller, whose top is faded into
 * the sky, and that picture is laid over the sky whole, so it fades in and out
 * as one.
 */
export function createPaintedDiorama(three: WebGLRenderer, canvas: HTMLCanvasElement, onChange: () => void): DioramaLayer {
  const picture = new Container();
  let core: Core | null = null;
  // Loaded art, the one used last at the end.
  const packs = new Map<string, Loaded>();
  const pending = new Set<string>();
  let target: RenderTexture | null = null;
  let shown: Sprite | null = null;
  let dusk: Sprite | null = null;
  let groundFade: Sprite | null = null;
  let edgeFade: Sprite | null = null;
  let built: Built | null = null;
  let leaving: Built | null = null;
  let crop: Crop = { left: 0, top: 0, right: 0, bottom: 0 };
  let placed = "";
  let dpr = 1;
  let alpha = 0;
  let motion = true;
  let disposed = false;
  /** The renderer or Ge-chan would not start, so no screen can be painted. */
  let broken = false;

  /**
   * Runs work that touches the GPU through PixiJS (resizing, uploading changed
   * geometry, unloading, destroying) inside the host's guard on the context
   * three.js shares.
   */
  const gpu = <T,>(work: () => T): T => (core ? core.host.run(work) : work());

  /** Painted art that cannot load: Lantern Haven's 3D scene takes over, another world's screens draw flat. */
  const fail = (planetId: string, message: string, error: unknown) => {
    console.warn(message, error);
    if (hasModels(planetId)) markPaintedFailed();
    else markDioramaFailed(planetId);
    onChange();
  };

  Promise.all([paintedHost(three), createGeChan()])
    .then(([host, geChan]) => {
      if (disposed) return;
      core = { host, geChan, brushes: createBrushes() };
      onChange();
    })
    .catch((error: unknown) => {
      if (disposed) return;
      broken = true;
      fail(currentDiorama()?.planetId ?? "hsk-1", "The painted scene could not start", error);
    });

  const fetchPack = (next: DioramaSpec, key: string) => {
    if (pending.has(key)) return;
    pending.add(key);
    const load: Promise<Loaded> = next.map
      ? loadMapPack(next.planetId).then((pack) => ({ kind: "map", pack }))
      : loadTrailPack(next.planetId, key.slice(next.planetId.length + 1)).then((pack) => ({ kind: "trail", pack }));
    load
      .then((loaded) => {
        pending.delete(key);
        if (disposed) return;
        packs.set(key, loaded);
        onChange();
      })
      .catch((error: unknown) => {
        pending.delete(key);
        if (!disposed) fail(next.planetId, "The painted art could not load", error);
      });
  };

  /** Lets go of art not used lately, never the art on screen. */
  const trim = () => {
    for (const [key, loaded] of packs) {
      if (packs.size <= KEPT_PACKS) return;
      if (key === built?.key || key === leaving?.key) continue;
      packs.delete(key);
      gpu(() => unloadPack(loaded.pack));
    }
  };

  /** The screen asking for paint, unless its planet draws flat. */
  const spec = () => {
    const asked = currentDiorama();
    if (!asked || !paintedPlanet(asked.planetId) || dioramaFailed(asked.planetId)) return null;
    if (!broken) return asked;
    markDioramaFailed(asked.planetId);
    return null;
  };

  /** The offscreen picture and the gradients over it, made with the first build. */
  const frame = ({ brushes }: Core) => {
    if (target) return;
    // Dynamic, so the sprite showing it follows when the scroller changes size.
    target = RenderTexture.create({ width: 2, height: 2, resolution: 1, dynamic: true });
    shown = new Sprite(target);
    dusk = new Sprite(brushes.fade);
    dusk.tint = 0x12203c;
    dusk.alpha = 0.5;
    groundFade = new Sprite(brushes.fade);
    groundFade.blendMode = "erase";
    edgeFade = new Sprite(brushes.fade);
    edgeFade.blendMode = "erase";
  };

  const drop = (old: Built) => {
    delete old.spec.element.dataset.diorama;
    gpu(() => {
      picture.removeChildren();
      old.scene.destroy();
    });
  };

  const pose = (current: Built) => gpu(() => current.scene.pose(current.hop, current.hop && hopPose(current.hop, current.stands), current.ignitions));

  const build = (next: DioramaSpec, desktop: boolean, width: number, floor: number, signature: string, ready: Core, key: string, loaded: Loaded) => {
    const layout = desktop ? next.desktop : next.phone;
    const points = layout.points.map((point) => ({ x: (point.x / 100) * width, y: point.y }));
    const shapes = next.map ? (desktop ? next.map.desktop : next.map.phone) : null;
    const px = (outline: readonly { x: number; y: number }[]) => outline.map((p) => ({ x: (p.x / 100) * width, y: p.y }));
    const map: MapPlan | null = shapes
      ? { width, height: layout.height, reach: Math.max(layout.height, floor), desktop, capitals: points, provinces: shapes.provinces.map(px), coast: px(shapes.coast) }
      : null;
    const plan = !map && loaded.kind === "trail"
      ? planTrail({ regionKey: next.regionKey, desktop, width, height: layout.height, floor, points, stops: next.stops, frames: loaded.pack.frames })
      : null;
    const anchor = Math.min(Math.max(0, next.anchor), points.length - 1);
    const bossIndex = plan?.boss?.index ?? -1;
    // A rebuild for a new width or layout carries on what was under way.
    const same = built?.spec.regionKey === next.regionKey ? built : null;
    const carried = same?.hop?.to === anchor ? same.hop : null;
    let previous: number | null = null;
    if (!carried) {
      const { stored } = remember(anchorKey(next.regionKey), String(anchor));
      previous = stored === null ? null : Number.parseInt(stored, 10);
    }
    const hop = planHop({ previous, anchor, bossIndex, motion, carried });
    const cleared = remember(clearedKey(next.regionKey), next.cleared ? "1" : "0");
    const arenaFresh = motion && next.cleared && cleared.kept && cleared.stored !== "1";
    const under = same?.ignitions.filter((ignition) => ignition.progress < 1) ?? [];
    const ignitions = under.length && motion ? under : planIgnitions(next.stops, hop, arenaFresh);

    if (built) drop(built);
    built = null;
    frame(ready);
    const art = { brushes: ready.brushes, geChan: ready.geChan };
    let scene: Scene;
    if (map && loaded.kind === "map") scene = buildMapScene(map, next.stops, next.map!.states, anchor, next.cleared, { ...loaded.pack, ...art });
    else if (plan && loaded.kind === "trail") scene = buildScene(plan, next.stops, anchor, next.cleared, { ...loaded.pack, ...art });
    else throw new Error(`The art loaded for ${key} does not fit the screen`);
    picture.addChild(scene.ground, dusk!, groundFade!, scene.stand, edgeFade!);
    const stands = plan ? plan.stands : mapStands(map!);
    built = { key, signature, spec: next, scene, stands, hop, ignitions, width };
    // Used last, kept longest.
    packs.delete(key);
    packs.set(key, loaded);
    trim();
    pose(built);
    placed = "";
  };

  /** Finishes a hop and every lantern at once. */
  const rest = (current: Built) => {
    current.hop = null;
    current.ignitions = current.ignitions.map((ignition) => ({ ...ignition, delay: 0, progress: 1 }));
    pose(current);
  };

  const leave = () => {
    if (leaving) drop(leaving);
    leaving = null;
    if (!built) return;
    if (motion) leaving = built;
    else {
      drop(built);
      alpha = 0;
    }
    built = null;
  };

  return {
    measure() {
      const next = spec();
      const key = next ? packKey(next) : "";
      const loaded = next ? packs.get(key) : undefined;
      if (next && !loaded) fetchPack(next, key);
      if (!next || !core || !loaded) {
        // A trail still loading lets the last one go, unless it is the same one.
        if (!built || (next && built.key === key)) return false;
        leave();
        return true;
      }
      const desktop = window.matchMedia(DESKTOP_QUERY).matches;
      const width = next.element.offsetWidth;
      if (!width) return false;
      const floor = Math.max(desktop ? next.desktop.height : next.phone.height, next.scroller.clientHeight);
      const signature = signatureOf(next, desktop, width, floor);
      let changed = false;
      if (leaving) {
        // A new trail while the last one fades: it arrives from nothing.
        drop(leaving);
        leaving = null;
        alpha = 0;
        changed = true;
      }
      if (!built || built.signature !== signature) {
        if (built && built.spec.regionKey !== next.regionKey) alpha = 0;
        try {
          build(next, desktop, width, floor, signature, core, key, loaded);
        } catch (error) {
          // The stage's frame loop must not die here.
          fail(next.planetId, "The painted scene could not be built", error);
          return true;
        }
        changed = true;
      } else if (built.spec !== next) {
        built.spec = next;
      }
      const current = built!;
      const canvasRect = canvas.getBoundingClientRect();
      const box = next.element.getBoundingClientRect();
      const view = next.scroller.getBoundingClientRect();
      crop = { left: view.left - canvasRect.left, top: view.top - canvasRect.top, right: view.right - canvasRect.left, bottom: view.bottom - canvasRect.top };
      // A CSS transform on the screen scales the trail; the scene scales with it.
      const scale = box.width / current.width || 1;
      const x = box.left - canvasRect.left;
      const y = box.top - canvasRect.top;
      const at = [x, y, scale, crop.left, crop.top, crop.right, crop.bottom, canvasRect.width, canvasRect.height].map((n) => n.toFixed(2)).join(",");
      if (at === placed) return changed;
      placed = at;
      // The picture covers what of the scroller is on the canvas.
      const left = Math.round(Math.max(0, crop.left) * dpr);
      const top = Math.round(Math.max(0, crop.top) * dpr);
      const w = Math.max(1, Math.round(Math.min(canvasRect.width, crop.right) * dpr) - left);
      const h = Math.max(1, Math.round(Math.min(canvasRect.height, crop.bottom) * dpr) - top);
      gpu(() => target!.resize(w, h));
      shown!.position.set(left, top);
      for (const layer of [current.scene.ground, current.scene.stand]) {
        layer.position.set(x * dpr - left, y * dpr - top);
        layer.scale.set(scale * dpr);
      }
      const edge = crop.top * dpr - top;
      for (const [gradient, depth] of [[dusk!, DUSK], [groundFade!, GROUND_FADE], [edgeFade!, EDGE_FADE]] as const) {
        gradient.position.set(0, edge);
        gradient.setSize(w, depth * dpr);
      }
      return true;
    },
    step(dt) {
      if (leaving) {
        alpha = motion ? Math.max(0, alpha - dt * 4) : 0;
        if (alpha === 0) {
          drop(leaving);
          leaving = null;
        }
        return true;
      }
      if (!built) return false;
      let moving = false;
      if (alpha < 1) {
        alpha = motion ? Math.min(1, alpha + dt * 2.2) : 1;
        moving = true;
      }
      const busy = Boolean(built.hop) || built.ignitions.some((ignition) => ignition.progress < 1);
      if (!busy) return moving;
      if (!motion) rest(built);
      else {
        if (built.hop) {
          const hop = advanceHop(built.hop, dt);
          built.hop = hopDone(hop) ? null : hop;
        }
        built.ignitions = built.ignitions.map((ignition) => advanceIgnition(ignition, built!.hop, dt));
        pose(built);
      }
      return true;
    },
    draw(time) {
      const current = built ?? leaving;
      if (!core || !current || !target || !shown) return;
      // Motion off with the clock past zero is the frozen screenshot clock: the actors
      // pose at that second, as the stage's figures do. Reduced motion draws at zero.
      const { host } = core;
      host.run(() => {
        // The boss's mesh uploads as it moves.
        current.scene.update(time, motion || time > 0);
        host.paint(picture, target!);
      });
      shown.alpha = alpha;
      core.host.draw(shown, crop);
      if (current === built) current.spec.element.dataset.diorama = "ready";
    },
    settle() {
      if (leaving) {
        drop(leaving);
        leaving = null;
        alpha = 0;
      }
      if (!built) return;
      alpha = 1;
      rest(built);
    },
    setMotion(allowed) {
      motion = allowed;
    },
    resize(_width, _height, ratio) {
      dpr = ratio;
      placed = "";
    },
    restore() {
      placed = "";
      onChange();
    },
    active: () => Boolean(built || leaving || spec()),
    dispose() {
      disposed = true;
      gpu(() => {
        if (built) drop(built);
        if (leaving) drop(leaving);
        built = leaving = null;
        core?.geChan.destroy();
        core?.brushes.destroy();
        for (const { pack } of packs.values()) {
          // The renderer is never destroyed, so free what it holds on the GPU.
          for (const source of pack.shared) source.unload();
          unloadPack(pack);
        }
        packs.clear();
        releaseSoftDot();
        for (const sprite of [shown, dusk, groundFade, edgeFade]) sprite?.destroy();
        target?.destroy(true);
        picture.destroy();
      });
      core = null;
    },
  };
}
