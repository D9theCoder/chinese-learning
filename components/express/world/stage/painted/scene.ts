/**
 * One built painted trail: the PixiJS display tree for a plan, and the few
 * things in it that change as Ge-chan hops and lanterns light.
 */
import { Container, Mesh, MeshGeometry, Sprite, TilingSprite, type Spritesheet, type Texture } from "pixi.js";
import type { DioramaStop } from "../planet-anchors";
import { createAtmosphere } from "./atmosphere";
import { createBoss } from "./boss";
import type { Brushes } from "./brushes";
import { depthAt, type Frames, type Placed, type Point, type TrailPlan } from "./layout";
import { ribbonIndices, ribbonPositions, ribbonUvs, samplePath, walkedPositions, type Sample } from "./path";
import { ignitionLight, litLanterns, padColor, walkedTo, type Hop, type Ignition } from "./state";
import type { PaintedActor, PaintedAtmosphere, PaintedGeChan } from "./types";

export type Art = {
  sheet: Spritesheet;
  frames: Frames;
  ground: Texture;
  path: Texture;
  brushes: Brushes;
  geChan: PaintedGeChan;
};

/** The path's half width on the ground, and the strip of `path.webp` it wears (its grass edges stay out). */
const PATH_HALF = 24;
const PATH_V = [0.17, 0.83] as const;
const PATH_PERIOD = ((PATH_HALF * 2) / (294 * (PATH_V[1] - PATH_V[0]))) * 512;

const SHADOW = 0x06121c;

/**
 * The tint of something standing at depth 0 (far) to 1 (near). `shade`, 0 to 1,
 * sets one of a kind a little darker than the next, so repeats read apart.
 */
function dusked(depth: number, shade = 0) {
  const near = Math.min(1, depth * 1.4);
  const mix = (far: number) => Math.round((far + (255 - far) * near) * (1 - shade * 0.14));
  return (mix(0xb2) << 16) | (mix(0xbe) << 8) | mix(0xda);
}
const LAMPLIGHT = 0xffa640;
/** The glow a lit post or arena lamp keeps at rest; the flare of catching light comes on top. */
const REST_HALO = 0.5;

/** A lantern post that can be dark, catching light or lit. */
type Lamp = { lit: Sprite; unlit: Sprite | null; halo: Sprite; haloSize: number };

export type Scene = {
  /** Under everything standing, and above it; the layer places both over the trail. */
  ground: Container;
  stand: Container;
  /** Redraws everything that follows progress: Ge-chan, the walked path and the lanterns. */
  pose(hop: Hop | null, at: { x: number; y: number; lift: number; progress: number } | null, ignitions: readonly Ignition[]): void;
  update(time: number, animated: boolean): void;
  destroy(): void;
};

export function buildScene(plan: TrailPlan, stops: readonly DioramaStop[], anchor: number, cleared: boolean, art: Art): Scene {
  const { sheet, frames, brushes, geChan } = art;
  const ground = new Container();
  const stand = new Container();
  const flat = new Container();
  const standing = new Container({ sortableChildren: true });
  const geometries: MeshGeometry[] = [];

  const sprite = (name: string, x: number, y: number, scale: number) => {
    const made = new Sprite(sheet.textures[name]);
    made.position.set(x, y);
    made.scale.set(scale);
    return made;
  };
  /** A soft shape `w` by `h`, centred: shadows, pools of colour, halos. */
  const blot = (texture: Texture, x: number, y: number, w: number, h: number, tint: number, alpha: number) => {
    const made = new Sprite(texture);
    made.anchor.set(0.5);
    made.position.set(x, y);
    made.setSize(w, h);
    made.tint = tint;
    made.alpha = alpha;
    return made;
  };
  const shadow = (x: number, y: number, w: number, h: number, alpha = 0.55) => flat.addChild(blot(brushes.soft, x, y, w, h, SHADOW, alpha));
  const stands = <T extends Container>(item: T, footY: number) => {
    item.zIndex = footY;
    standing.addChild(item);
    return item;
  };

  /* Ground: the tile, then soft blotches to break it up. */
  const floor = new TilingSprite({ texture: art.ground, width: plan.width + 1200, height: plan.reach + 1200 });
  floor.position.set(-600, -600);
  floor.tileScale.set(512 / art.ground.width);
  floor.tint = 0xdfe9f4;
  ground.addChild(floor);
  const tones = { deep: [0x071726, 0.42], moss: [0x8ba24a, 0.13], dusk: [0x2b4f7c, 0.24] } as const;
  for (const patch of plan.patches) {
    const [tint, alpha] = tones[patch.tone];
    ground.addChild(blot(brushes.soft, patch.x, patch.y, patch.rx * 2, patch.ry * 2, tint, alpha));
  }

  /* The path: a shadow that seats it, the way ahead dim, the walked way warm. */
  const samples: Sample[] = samplePath(plan.path);
  const ribbon = (texture: Texture, positions: Float32Array, uvs: Float32Array, tint: number, alpha: number) => {
    const geometry = new MeshGeometry({ positions, uvs, indices: ribbonIndices(samples.length) });
    geometries.push(geometry);
    const mesh = new Mesh({ geometry, texture });
    mesh.tint = tint;
    mesh.alpha = alpha;
    ground.addChild(mesh);
    return geometry;
  };
  const softAcross = () => ribbonUvs(samples, Number.POSITIVE_INFINITY, 0, 1).map((value, i) => (i % 2 === 0 ? 0.5 : value));
  const walked = new Float32Array(samples.length * 4);
  const glow = new Float32Array(samples.length * 4);
  let walkedGeometry: MeshGeometry | null = null;
  let glowGeometry: MeshGeometry | null = null;
  if (samples.length) {
    ribbon(brushes.soft, ribbonPositions(samples, PATH_HALF * 1.75), softAcross(), SHADOW, 0.7);
    const uvs = ribbonUvs(samples, PATH_PERIOD, PATH_V[0], PATH_V[1]);
    ribbon(art.path, ribbonPositions(samples, PATH_HALF), uvs, 0x7d87a6, 0.92);
    glowGeometry = ribbon(brushes.soft, glow, softAcross(), LAMPLIGHT, 0.34);
    walkedGeometry = ribbon(art.path, walked, uvs, 0xfff0d6, 1);
  }
  ground.addChild(flat);

  // The lamplight at the head of the walked way: only while she is on it.
  const lead = blot(brushes.soft, 0, 0, PATH_HALF * 4.4, PATH_HALF * 2.8, LAMPLIGHT, 0.34);
  lead.blendMode = "add";
  lead.visible = false;
  flat.addChild(lead);

  /* The boss's platform under the stops' pads, then each pad and its state. */
  let boss: PaintedActor | null = null;
  const lamps = new Map<number, Lamp>();
  const arena: Lamp[] = [];

  const lamp = (post: Placed): Lamp => {
    const [dx, dy] = frames.post_lit?.lights?.[0] ?? [14, -35];
    shadow(post.x + 5, post.y + 1, 30 * post.scale, 12 * post.scale, 0.6);
    const unlit = sheet.textures.post_unlit ? stands(sprite("post_unlit", post.x, post.y, post.scale), post.y) : null;
    const lit = stands(sprite("post_lit", post.x, post.y, post.scale), post.y + 0.1);
    const halo = blot(brushes.soft, post.x + dx * post.scale, post.y + dy * post.scale, 46, 46, LAMPLIGHT, 0);
    halo.blendMode = "add";
    stands(halo, post.y + 0.2);
    return { lit, unlit, halo, haloSize: 46 * post.scale };
  };

  if (plan.boss) {
    const { x, y, platformScale, bossScale } = plan.boss;
    if (sheet.textures.platform) {
      const w = (frames.platform?.w ?? 184) * platformScale;
      shadow(x + 8, y + w * 0.17, w * 1.2, w * 0.62, 0.75);
      const platform = sprite("platform", x, y, platformScale);
      platform.tint = 0xc2c8dc;
      flat.addChild(platform);
      if (cleared) {
        const ring = blot(brushes.ring, x, y, w * 0.74, w * 0.45, 0xffd27a, 0.75);
        flat.addChild(ring);
      }
    }
    shadow(x + 4, y + 2, 92 * bossScale, 34 * bossScale, 0.5);
    boss = createBoss(sheet, cleared);
    const holder = new Container();
    holder.position.set(x, y);
    holder.scale.set(bossScale);
    holder.addChild(boss.view);
    stands(holder, y);
    for (const post of plan.boss.arena) if (sheet.textures.post_lit) arena.push(lamp(post));
  }

  for (const pad of plan.pads) {
    const stop = stops[pad.index];
    if (!stop) continue;
    const w = (frames.pad?.w ?? 76) * pad.scale;
    const discW = w * 0.75;
    const discH = (frames.pad?.h ?? 56) * pad.scale * 0.62;
    const next = stop.state === "next";
    shadow(pad.x + 6, pad.y + 15, w * 1.3, w * 0.74, 0.7);
    if (next) {
      const pool = blot(brushes.soft, pad.x, pad.y + 6, w * 2.1, w * 1.3, 0xffb347, 0.55);
      pool.blendMode = "add";
      flat.addChild(pool);
    }
    const stone = sprite("pad", pad.x, pad.y, pad.scale);
    stone.tint = next ? 0xffe3ae : 0xdfe3ee;
    flat.addChild(stone);
    flat.addChild(blot(brushes.disc, pad.x, pad.y, discW, discH, padColor(stop), stop.state === "todo" ? 0.62 : 0.8));
    // A soft highlight from the upper left keeps the colour looking like stone.
    flat.addChild(blot(brushes.soft, pad.x - discW * 0.16, pad.y - discH * 0.16, discW * 0.7, discH * 0.7, 0xffffff, next ? 0.4 : 0.2));
    if (next) {
      const ring = blot(brushes.ring, pad.x, pad.y, w * 1.04, w * 0.66, 0xffd27a, 0.95);
      flat.addChild(ring);
    }
  }
  for (const post of plan.posts) if (sheet.textures.post_lit) lamps.set(post.index, lamp(post));

  /* The gate and the scenery. */
  if (plan.gate && sheet.textures[plan.gate.name]) {
    const { x, y, scale, name } = plan.gate;
    // Under each pillar's stone foot.
    shadow(x - 40 * scale, y + 16 * scale, 74 * scale, 30 * scale, 0.7);
    shadow(x + 52 * scale, y - 24 * scale, 74 * scale, 30 * scale, 0.7);
    stands(sprite(name, x, y, scale), y);
  }
  for (const prop of plan.props) {
    const frame = frames[prop.name];
    if (!frame) continue;
    const item = sprite(prop.name, prop.x, prop.y, prop.scale);
    if (prop.flat) {
      flat.addChild(item);
      continue;
    }
    const w = frame.w * prop.scale;
    // Further things sit back into the cool of the evening.
    item.tint = dusked(depthAt(prop.y, plan.reach), Math.abs(Math.sin(prop.x * 12.9898 + prop.y * 78.233)));
    const trunk = prop.name === "willow" || prop.name === "bamboo";
    shadow(prop.x + w * 0.07, prop.y + 2, w * (trunk ? 0.72 : 1.06), w * (trunk ? 0.24 : 0.46), trunk ? 0.55 : 0.7);
    stands(item, prop.y);
  }

  /* Ge-chan and her shadow. */
  const geShadow = blot(brushes.soft, 0, 0, 56, 24, SHADOW, 0.6);
  flat.addChild(geShadow);
  const rest: Point | undefined = plan.stands[anchor];
  if (rest) standing.addChild(geChan.view);

  stand.addChild(standing);

  /* The atmosphere is made again whenever the set of burning lanterns changes. */
  let atmosphere: PaintedAtmosphere | null = null;
  let burning = "";
  const relight = (ignitions: readonly Ignition[]) => {
    const lanterns = litLanterns(plan, stops, cleared, ignitions, frames);
    const key = lanterns.map((l) => `${l.x.toFixed(0)},${l.y.toFixed(0)}`).join(" ");
    if (atmosphere && key === burning) return;
    burning = key;
    atmosphere?.destroy();
    atmosphere = createAtmosphere({ width: plan.width, height: plan.height, lanterns });
    ground.addChild(atmosphere.below);
    stand.addChild(atmosphere.above);
  };

  /** A post's light at ignition progress `p` (0 dark, 1 lit): the flare only shows while it catches. */
  const shine = (target: Lamp, p: number) => {
    const { on, flare } = ignitionLight(p);
    target.lit.alpha = on;
    target.lit.visible = on > 0;
    if (target.unlit) target.unlit.visible = on < 1;
    target.halo.visible = on > 0;
    target.halo.alpha = REST_HALO * on + 0.45 * flare;
    const size = target.haloSize * (0.7 + 0.3 * on) * (1 + 0.9 * flare);
    target.halo.setSize(size, size);
  };

  let walkedAt = Number.NaN;
  return {
    ground,
    stand,
    pose(hop, at, ignitions) {
      const progressOf = (key: number | null, lit: boolean) => ignitions.find((i) => i.stop === key)?.progress ?? (lit ? 1 : 0);
      for (const [index, target] of lamps) shine(target, progressOf(index, stops[index]?.state === "done"));
      for (const target of arena) shine(target, progressOf(null, cleared));
      relight(ignitions);

      const reached = walkedTo(hop, anchor, cleared, plan.points.length) + plan.lead;
      if (reached !== walkedAt && walkedGeometry && glowGeometry) {
        walkedAt = reached;
        walkedPositions(samples, PATH_HALF, reached, walked);
        walkedPositions(samples, PATH_HALF * 1.6, reached, glow);
        walkedGeometry.getBuffer("aPosition").update();
        glowGeometry.getBuffer("aPosition").update();
        const end = walked.length - 4;
        lead.position.set((walked[end] + walked[end + 2]) / 2, (walked[end + 1] + walked[end + 3]) / 2);
      }
      lead.visible = Boolean(hop && hop.delay <= 0 && walkedGeometry);

      const here = at ?? (rest ? { x: rest.x, y: rest.y, lift: 0, progress: 0 } : null);
      geShadow.visible = Boolean(here);
      if (!here) return;
      geChan.view.position.set(here.x, here.y - here.lift);
      // Sorted by the ground under her, not by how high she is.
      geChan.view.zIndex = here.y + 1;
      // Still on her pad until the hop starts.
      geChan.setHop(at && hop && hop.delay <= 0 ? at.progress : null);
      const small = 1 - (here.lift / 52) * 0.35;
      geShadow.position.set(here.x + 2, here.y + 2);
      geShadow.setSize(56 * small, 24 * small);
    },
    update(time, animated) {
      geChan.update(time, animated);
      boss?.update(time, animated);
      atmosphere?.update(time, animated);
    },
    destroy() {
      // Ge-chan outlives the build.
      geChan.view.removeFromParent();
      geChan.setHop(null);
      boss?.view.removeFromParent();
      boss?.destroy();
      atmosphere?.destroy();
      ground.destroy({ children: true });
      stand.destroy({ children: true });
      for (const geometry of geometries) geometry.destroy(true);
    },
  };
}
