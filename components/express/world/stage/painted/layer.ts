import { Assets, Container, Sprite, TilingSprite, type Spritesheet, type Texture } from "pixi.js";
import type { WebGLRenderer } from "three";
import type { DioramaLayer } from "../diorama";
import { currentDiorama, type DioramaSpec } from "../planet-anchors";
import { markPaintedFailed, paintedFor } from "./art";
import { createAtmosphere } from "./atmosphere";
import { createBoss } from "./boss";
import { createGeChan } from "./ge-chan";
import { paintedHost, type Crop, type PaintedHost } from "./pixi-host";
import type { PaintedActor, PaintedAtmosphere, PaintedGeChan } from "./types";

const BASE = "/world/painted/lantern-haven";
// The trail swaps layouts at the same width (`Trail.tsx`).
const DESKTOP_QUERY = "(min-width: 1040px)";

type Art = { sheet: Spritesheet; ground: Texture; geChan: PaintedGeChan };

type Built = {
  spec: DioramaSpec;
  width: number;
  boss: PaintedActor | null;
  atmosphere: PaintedAtmosphere;
};

/**
 * A region's trail in painted 2.5D, drawn by PixiJS into the stage's canvas.
 * It answers to the same shape as the 3D diorama.
 */
export function createPaintedDiorama(three: WebGLRenderer, canvas: HTMLCanvasElement, onChange: () => void): DioramaLayer {
  const root = new Container();
  let host: PaintedHost | null = null;
  let art: Art | null = null;
  let built: Built | null = null;
  let crop: Crop = { left: 0, top: 0, right: 0, bottom: 0 };
  let placed = "";
  let dpr = 1;
  let motion = true;
  let disposed = false;

  Promise.all([
    paintedHost(three),
    Assets.load<Spritesheet>(`${BASE}/atlas.json`),
    Assets.load<Texture>(`${BASE}/ground.webp`),
    createGeChan(),
  ])
    .then(([ready, sheet, ground, geChan]) => {
      if (disposed) return;
      host = ready;
      art = { sheet, ground, geChan };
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

  const teardown = () => {
    if (!built) return;
    delete built.spec.element.dataset.diorama;
    // Ge-chan outlives the build; everything else is made again.
    art?.geChan.view.removeFromParent();
    built.boss?.destroy();
    built.atmosphere.destroy();
    for (const child of root.removeChildren()) child.destroy({ children: true });
    built = null;
    placed = "";
  };

  const build = (next: DioramaSpec, width: number, { sheet, ground, geChan }: Art) => {
    teardown();
    const layout = window.matchMedia(DESKTOP_QUERY).matches ? next.desktop : next.phone;
    const points = layout.points.map((point) => ({ x: (point.x / 100) * width, y: point.y }));
    const floor = new TilingSprite({ texture: ground, width: width + 1200, height: layout.height + 1200 });
    floor.position.set(-600, -600);
    floor.tileScale.set(512 / ground.width);
    const sorted = new Container({ sortableChildren: true });
    const atmosphere = createAtmosphere({ width, height: layout.height, lanterns: [] });
    root.addChild(floor, atmosphere.below, sorted, atmosphere.above);

    let boss: PaintedActor | null = null;
    next.stops.forEach((stop, index) => {
      const point = points[index];
      if (!point) return;
      const pad = new Sprite(sheet.textures[stop.kind === "boss" ? "platform" : "pad"]);
      pad.position.set(point.x, point.y);
      pad.zIndex = -10000 + point.y;
      sorted.addChild(pad);
      if (stop.kind === "boss") {
        boss = createBoss(sheet, next.cleared);
        boss.view.position.set(point.x, point.y);
        boss.view.zIndex = point.y;
        sorted.addChild(boss.view);
      }
    });
    const stand = points[next.anchor];
    if (stand) {
      geChan.view.position.set(stand.x, stand.y);
      geChan.view.zIndex = stand.y + 1;
      sorted.addChild(geChan.view);
    }
    built = { spec: next, width, boss, atmosphere };
  };

  return {
    measure() {
      const next = spec();
      if (!next || !art) {
        if (!built) return false;
        teardown();
        return true;
      }
      const box = next.element.getBoundingClientRect();
      let changed = false;
      if (!built || built.spec !== next || built.width !== next.element.offsetWidth) {
        build(next, next.element.offsetWidth, art);
        changed = true;
      }
      const canvasRect = canvas.getBoundingClientRect();
      const view = next.scroller.getBoundingClientRect();
      crop = { left: view.left - canvasRect.left, top: view.top - canvasRect.top, right: view.right - canvasRect.left, bottom: view.bottom - canvasRect.top };
      // A CSS transform on the screen scales the trail; the scene scales with it.
      const scale = next.element.offsetWidth ? box.width / next.element.offsetWidth : 1;
      const x = box.left - canvasRect.left;
      const y = box.top - canvasRect.top;
      const at = `${x.toFixed(1)},${y.toFixed(1)},${scale.toFixed(3)},${crop.top},${crop.bottom}`;
      if (at !== placed) {
        placed = at;
        root.position.set(x * dpr, y * dpr);
        root.scale.set(scale * dpr);
        changed = true;
      }
      return changed;
    },
    step: () => false,
    draw(time) {
      if (!host || !built || !art) return;
      art.geChan.update(time, motion);
      built.boss?.update(time, motion);
      built.atmosphere.update(time, motion);
      host.draw(root, crop);
      built.spec.element.dataset.diorama = "ready";
    },
    settle() {},
    setMotion(allowed) {
      motion = allowed;
    },
    resize(_width, _height, ratio) {
      dpr = ratio;
      placed = "";
    },
    restore() {
      onChange();
    },
    active: () => Boolean(built || spec()),
    dispose() {
      disposed = true;
      teardown();
      art?.geChan.destroy();
      art = null;
    },
  };
}
