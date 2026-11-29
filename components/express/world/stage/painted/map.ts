/**
 * A planet's landing map, painted: the world's water, one province per chapter
 * wearing that chapter's own ground and landmark, and the road joining their
 * capitals (the same shapes the HTML links stand on, `province-map.ts`).
 * It answers to the same shape as a painted trail's scene.
 */
import { Container, Graphics, Mesh, MeshGeometry, Sprite, TilingSprite, type Texture } from "pixi.js";
import type { DioramaStop } from "../planet-anchors";
import { createAtmosphere } from "./atmosphere";
import type { Sheet } from "./assets";
import type { Brushes } from "./brushes";
import { seededRandom, type Frames, type Point } from "./layout";
import { ribbonIndices, ribbonPositions, ribbonUvs, samplePath, walkedPositions } from "./path";
import type { Scene } from "./scene";
import { ignitionLight, walkedTo, type Ignition, type Lantern } from "./state";
import type { PaintedAtmosphere, PaintedGeChan } from "./types";

export type MapArt = {
  sheet: Sheet;
  frames: Frames;
  water: Texture;
  path: Texture;
  brushes: Brushes;
  geChan: PaintedGeChan;
};

export type MapPlan = {
  width: number;
  height: number;
  /** How far down the water is dressed. */
  reach: number;
  desktop: boolean;
  capitals: readonly Point[];
  provinces: readonly (readonly Point[])[];
  coast: readonly Point[];
};

/** Where Ge-chan's feet are on each capital. */
export const mapStands = (plan: MapPlan): Point[] => plan.capitals.map((p) => ({ x: p.x + 8, y: p.y + 10 }));

/** A province's chapter, from its place along the road: 0 -> `r01`. */
export const chapterKey = (index: number) => `r${String(index + 1).padStart(2, "0")}`;

const ROAD_HALF = 9;
const ROAD_V = [0.17, 0.83] as const;
const ROAD_PERIOD = ((ROAD_HALF * 2) / (294 * (ROAD_V[1] - ROAD_V[0]))) * 512;
const SHADOW = 0x06121c;
const LAMPLIGHT = 0xffa640;

const flatten = (points: readonly Point[], dy = 0) => points.flatMap((p) => [p.x, p.y + dy]);

/**
 * A province as a fan of triangles round its capital (every province is convex
 * enough to be seen from there), wearing the whole of its ground texture once.
 */
export function provinceMesh(outline: readonly Point[], centre: Point) {
  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  const side = Math.max(1, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const mid = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const points = [centre, ...outline];
  const positions = new Float32Array(points.flatMap((p) => [p.x, p.y]));
  const uvs = new Float32Array(points.flatMap((p) => [(p.x - mid.x) / side + 0.5, (p.y - mid.y) / side + 0.5]));
  const indices = new Uint32Array(outline.flatMap((_, i) => [0, i + 1, ((i + 1) % outline.length) + 1]));
  return { positions, uvs, indices };
}

export function buildMapScene(plan: MapPlan, stops: readonly DioramaStop[], states: readonly ("lit" | "current" | "dim")[], anchor: number, cleared: boolean, art: MapArt): Scene {
  const { sheet, frames, brushes, geChan } = art;
  const ground = new Container();
  const stand = new Container();
  const flat = new Container();
  const standing = new Container({ sortableChildren: true });
  const geometries: MeshGeometry[] = [];
  const stands = mapStands(plan);
  const scale = plan.desktop ? 0.95 : 0.7;

  const blot = (texture: Texture, x: number, y: number, w: number, h: number, tint: number, alpha: number) => {
    const made = new Sprite(texture);
    made.anchor.set(0.5);
    made.position.set(x, y);
    made.setSize(w, h);
    made.tint = tint;
    made.alpha = alpha;
    return made;
  };
  const sprite = (name: string, x: number, y: number, size: number) => {
    const made = new Sprite(sheet.textures[name]);
    made.position.set(x, y);
    made.scale.set(size);
    return made;
  };
  const shadow = (x: number, y: number, w: number, h: number, alpha = 0.5) => flat.addChild(blot(brushes.soft, x, y, w, h, SHADOW, alpha));
  const upright = <T extends Container>(item: T, footY: number) => {
    item.zIndex = footY;
    standing.addChild(item);
    return item;
  };

  /* Water, then the island: its shadow, its earth side, and a province per chapter. */
  const water = new TilingSprite({ texture: art.water, width: plan.width + 1200, height: plan.reach + 1200 });
  water.position.set(-600, -600);
  water.tileScale.set(420 / art.water.width);
  ground.addChild(water);
  ground.addChild(new Graphics().poly(flatten(plan.coast, 18)).fill({ color: 0x030a12, alpha: 0.45 }));
  ground.addChild(new Graphics().poly(flatten(plan.coast, 9)).fill({ color: 0x3b2b27 }).stroke({ color: 0x1c1412, width: 2 }));
  ground.addChild(new Graphics().poly(flatten(plan.coast)).fill({ color: 0x33503f }));

  plan.provinces.forEach((outline, index) => {
    const texture = sheet.textures[`land-${chapterKey(index)}`];
    if (!texture || outline.length < 3) return;
    const geometry = new MeshGeometry(provinceMesh(outline, plan.capitals[index]));
    geometries.push(geometry);
    const mesh = new Mesh({ geometry, texture });
    // Not reached yet: cooler and dimmer, still plainly its own country.
    mesh.tint = states[index] === "dim" ? 0xa3abc8 : 0xffffff;
    ground.addChild(mesh);
  });
  const borders = new Graphics();
  plan.provinces.forEach((outline) => {
    borders.poly(flatten(outline)).stroke({ color: 0x141c16, width: 3, alpha: 0.75, join: "round" });
  });
  const current = plan.provinces[states.indexOf("current")];
  if (current) borders.poly(flatten(current)).stroke({ color: 0xffd27a, width: 3, join: "round" });
  borders.poly(flatten(plan.coast)).stroke({ color: 0xeaddb2, width: 2.5, alpha: 0.7, join: "round" });
  ground.addChild(borders);

  /* The road from the first capital to the last: walked as far as the learner is. */
  const samples = samplePath(plan.capitals);
  const walked = new Float32Array(samples.length * 4);
  let walkedGeometry: MeshGeometry | null = null;
  const ribbon = (positions: Float32Array, tint: number, alpha: number) => {
    const geometry = new MeshGeometry({ positions, uvs: ribbonUvs(samples, ROAD_PERIOD, ROAD_V[0], ROAD_V[1]), indices: ribbonIndices(samples.length) });
    geometries.push(geometry);
    const mesh = new Mesh({ geometry, texture: art.path });
    mesh.tint = tint;
    mesh.alpha = alpha;
    ground.addChild(mesh);
    return geometry;
  };
  if (samples.length) {
    ribbon(ribbonPositions(samples, ROAD_HALF), 0x8b93ab, 0.9);
    walkedGeometry = ribbon(walked, 0xfff0d6, 1);
  }
  ground.addChild(flat);

  /* Each capital: its pad, its chapter's landmark, a lantern and a little scenery. */
  const lamps = new Map<number, { lit: Sprite; unlit: Sprite; halo: Sprite }>();
  plan.capitals.forEach((capital, index) => {
    const { x, y } = capital;
    const dim = states[index] === "dim";
    shadow(x + 3, y + 9, 74 * scale, 38 * scale);
    flat.addChild(sprite("pad", x, y, 0.62 * scale));
    if (states[index] === "current") {
      const ring = blot(brushes.ring, x, y, 66 * scale, 42 * scale, 0xffd27a, 0.95);
      flat.addChild(ring);
    }
    const mark = `mark-${chapterKey(index)}`;
    if (sheet.textures[mark]) {
      const at = { x: x - 36 * scale - 6, y: y + 4 };
      shadow(at.x + 3, at.y, (frames[mark]?.w ?? 70) * scale * 0.9, 22 * scale, 0.55);
      const item = sprite(mark, at.x, at.y, scale);
      item.tint = dim ? 0xb9c1dc : 0xffffff;
      upright(item, at.y);
    }
    const post = { x: x + 30 * scale + 4, y: y + 6 };
    shadow(post.x + 3, post.y, 18 * scale, 8 * scale);
    const unlit = upright(sprite("post_unlit", post.x, post.y, 0.58 * scale), post.y);
    const lit = upright(sprite("post_lit", post.x, post.y, 0.58 * scale), post.y + 0.1);
    const halo = blot(brushes.soft, post.x + 6 * scale, post.y - 24 * scale, 28 * scale, 28 * scale, LAMPLIGHT, 0);
    halo.blendMode = "add";
    upright(halo, post.y + 0.2);
    lamps.set(index, { lit, unlit, halo });

    const random = seededRandom(`map:${index}`);
    for (let i = 0; i < 3; i++) {
      const name = ["rock", "tuft", "flowers", "pebbles", "bush"][Math.floor(random() * 5)];
      // Above and beside the capital: the name plaque hangs below it.
      const dx = (random() < 0.5 ? -1 : 1) * (18 + random() * 34) * scale;
      const dy = -(26 + random() * 24) * scale;
      if (sheet.textures[name]) upright(sprite(name, x + dx, y + dy, (0.5 + random() * 0.2) * scale), y + dy);
    }
  });

  const rest = stands[anchor];
  const geShadow = blot(brushes.soft, 0, 0, 52, 22, SHADOW, 0.55);
  flat.addChild(geShadow);
  if (rest) standing.addChild(geChan.view);
  geChan.setCheer(cleared);
  // A map is drawn smaller than a trail, and so is she.
  geChan.view.scale.set(plan.desktop ? 0.88 : 0.72);
  stand.addChild(standing);

  let atmosphere: PaintedAtmosphere | null = null;
  let burning = "";
  const relight = (ignitions: readonly Ignition[]) => {
    const lanterns: Lantern[] = [];
    for (const [index] of lamps) {
      if (stops[index]?.state !== "done" || ignitions.some((i) => i.stop === index && i.progress < 1)) continue;
      const capital = plan.capitals[index];
      lanterns.push({ x: capital.x + 36 * scale + 4, y: capital.y - 18 * scale, ground: capital.y + 6 });
    }
    const key = lanterns.map((l) => `${l.x.toFixed(0)},${l.y.toFixed(0)}`).join(" ");
    if (atmosphere && key === burning) return;
    burning = key;
    atmosphere?.destroy();
    atmosphere = createAtmosphere({ width: plan.width, height: plan.height, lanterns });
    ground.addChild(atmosphere.below);
    stand.addChild(atmosphere.above);
  };

  let walkedAt = Number.NaN;
  return {
    ground,
    stand,
    pose(hop, at, ignitions) {
      for (const [index, target] of lamps) {
        const progress = ignitions.find((i) => i.stop === index)?.progress ?? (stops[index]?.state === "done" ? 1 : 0);
        const { on, flare } = ignitionLight(progress);
        target.lit.visible = on > 0;
        target.lit.alpha = on;
        target.unlit.visible = on < 1;
        target.halo.visible = flare > 0;
        target.halo.alpha = 0.5 * flare;
      }
      relight(ignitions);
      const reached = walkedTo(hop, anchor, cleared, plan.capitals.length);
      if (reached !== walkedAt && walkedGeometry) {
        walkedAt = reached;
        walkedPositions(samples, ROAD_HALF, reached, walked);
        walkedGeometry.getBuffer("aPosition").update();
      }
      const here = at ?? (rest ? { x: rest.x, y: rest.y, lift: 0, progress: 0 } : null);
      geShadow.visible = Boolean(here);
      if (!here) return;
      geChan.view.position.set(here.x, here.y - here.lift);
      geChan.view.zIndex = here.y + 1;
      geChan.setHop(at && hop && hop.delay <= 0 ? at.progress : null);
      geShadow.position.set(here.x + 2, here.y + 2);
    },
    update(time, animated) {
      geChan.update(time, animated);
      atmosphere?.update(time, animated);
    },
    destroy() {
      geChan.view.removeFromParent();
      geChan.view.scale.set(1);
      geChan.setHop(null);
      atmosphere?.destroy();
      ground.destroy({ children: true });
      stand.destroy({ children: true });
      for (const geometry of geometries) geometry.destroy(true);
    },
  };
}
