import { Assets, Container, RenderTexture, Sprite, type Spritesheet, type Texture } from "pixi.js";
import type { WebGLRenderer } from "three";
import type { DioramaLayer } from "../diorama";
import { currentDiorama, type DioramaSpec } from "../planet-anchors";
import { markPaintedFailed, paintedFor } from "./art";
import { createBrushes } from "./brushes";
import { createGeChan } from "./ge-chan";
import type { Frame, Frames } from "./layout";
import { planTrail } from "./layout";
import { paintedHost, type Crop, type PaintedHost } from "./pixi-host";
import { buildScene, type Art, type Scene } from "./scene";
import { advanceHop, advanceIgnition, anchorKey, clearedKey, hopDone, hopPose, planHop, planIgnitions, signatureOf, type Hop, type Ignition } from "./state";

const BASE = "/world/painted/lantern-haven";
// The trail swaps layouts at the same width (`Trail.tsx`).
const DESKTOP_QUERY = "(min-width: 1040px)";
/** At the scroller's top the ground dissolves into the sky; standing things only over a short edge. */
const GROUND_FADE = 112;
const EDGE_FADE = 26;
/** The far ground cools into the dusk over this much. */
const DUSK = 280;

type Built = {
  signature: string;
  spec: DioramaSpec;
  scene: Scene;
  stands: readonly { x: number; y: number }[];
  hop: Hop | null;
  ignitions: Ignition[];
  /** The trail's laid-out width this was built for. */
  width: number;
};

/** The sheet's frames in CSS px, with the lantern lights its JSON carries. */
function framesOf(sheet: Spritesheet): Frames {
  const lights = (sheet.data as { lights?: Record<string, [number, number][]> }).lights ?? {};
  const frames: Record<string, Frame> = {};
  for (const [name, texture] of Object.entries(sheet.textures)) {
    frames[name] = { w: texture.width, h: texture.height, ax: texture.defaultAnchor?.x ?? 0.5, ay: texture.defaultAnchor?.y ?? 1, lights: lights[name] };
  }
  return frames;
}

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
 * A region's trail in painted 2.5D, drawn by PixiJS into the stage's canvas.
 * It answers to the same shape as the 3D diorama. The scene is painted into an
 * offscreen picture the size of the trail's scroller, whose top is faded into
 * the sky, and that picture is laid over the sky whole, so it fades in and out
 * as one.
 */
export function createPaintedDiorama(three: WebGLRenderer, canvas: HTMLCanvasElement, onChange: () => void): DioramaLayer {
  const picture = new Container();
  let host: PaintedHost | null = null;
  let art: Art | null = null;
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

  Promise.all([
    paintedHost(three),
    Assets.load<Spritesheet>(`${BASE}/atlas.json`),
    Assets.load<Texture>(`${BASE}/ground.webp`),
    Assets.load<Texture>(`${BASE}/path.webp`),
    createGeChan(),
  ])
    .then(([ready, sheet, ground, path, geChan]) => {
      if (disposed) return;
      // Painted at two texels per CSS px, so they are drawn smaller: mipmaps keep them clean.
      const atlas = Object.values(sheet.textures)[0]?.source;
      for (const source of [atlas, ground.source, path.source]) if (source) source.autoGenerateMipmaps = true;
      path.source.style.addressMode = "repeat";
      host = ready;
      art = { sheet, frames: framesOf(sheet), ground, path, brushes: createBrushes(), geChan };
      onChange();
    })
    .catch((error: unknown) => {
      console.warn("The painted trail could not start", error);
      markPaintedFailed();
      onChange();
    });

  const spec = () => {
    const asked = currentDiorama();
    return asked && paintedFor(asked) ? asked : null;
  };

  /** The offscreen picture and the gradients over it, made with the first build. */
  const frame = ({ brushes }: Art) => {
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
    picture.removeChildren();
    old.scene.destroy();
  };

  const pose = (current: Built) => current.scene.pose(current.hop, current.hop && hopPose(current.hop, current.stands), current.ignitions);

  const build = (next: DioramaSpec, desktop: boolean, width: number, floor: number, signature: string, ready: Art) => {
    const layout = desktop ? next.desktop : next.phone;
    const plan = planTrail({
      regionKey: next.regionKey,
      desktop,
      width,
      height: layout.height,
      floor,
      points: layout.points.map((point) => ({ x: (point.x / 100) * width, y: point.y })),
      stops: next.stops,
      frames: ready.frames,
    });
    const anchor = Math.min(Math.max(0, next.anchor), plan.points.length - 1);
    const bossIndex = plan.boss?.index ?? -1;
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
    const scene = buildScene(plan, next.stops, anchor, next.cleared, ready);
    picture.addChild(scene.ground, dusk!, groundFade!, scene.stand, edgeFade!);
    built = { signature, spec: next, scene, stands: plan.stands, hop, ignitions, width };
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
      if (!next || !art) {
        if (!built) return false;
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
          build(next, desktop, width, floor, signature, art);
        } catch (error) {
          // The stage's frame loop must not die here: the 3D scene takes over.
          console.warn("The painted trail could not be built", error);
          markPaintedFailed();
          onChange();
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
      target!.resize(w, h);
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
      if (!host || !current || !target || !shown) return;
      // Motion off with the clock past zero is the frozen screenshot clock: the actors
      // pose at that second, as the stage's figures do. Reduced motion draws at zero.
      current.scene.update(time, motion || time > 0);
      host.paint(picture, target);
      shown.alpha = alpha;
      host.draw(shown, crop);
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
      if (built) drop(built);
      if (leaving) drop(leaving);
      built = leaving = null;
      art?.geChan.destroy();
      art?.brushes.destroy();
      for (const sprite of [shown, dusk, groundFade, edgeFade]) sprite?.destroy();
      target?.destroy(true);
      picture.destroy();
      art = null;
    },
  };
}
