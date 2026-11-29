import { Assets, Container, Rectangle, Sprite, Texture } from "pixi.js";
import { faceAtTime, GE_CHAN_ATLAS_UV, type GeChanExpression, type GeChanFaceCell } from "@/lib/express/world/ge-chan-pose";
import { evaluatePuppetPose, type GeChanPuppetManifest } from "../ge-chan-puppet";
import type { PaintedGeChan } from "./types";

// The same layered puppet as the 3D stage (`ge-chan-puppet.ts`): its parts, its
// face atlas and its pose function, hung on PixiJS containers instead.

const MANIFEST = "/world/cast/ge-chan-puppet.json";
/** Ge-chan's height on the trail, in CSS px. */
const HEIGHT = 96;
/** A warm touch so the clean illustration sits in the dusk light. */
const TINT = 0xfff3e6;
const BLEND_SECONDS = 0.22;
const HOP_PERIOD = 0.6;

const IDLE: GeChanExpression = { clip: "idle", eyes: "eye-neutral", mouth: "mouth-smile", blink: true };
const CHEER: GeChanExpression = { clip: "cheer", eyes: "eye-happy", mouth: "mouth-open", blink: false };
const HOP: GeChanExpression = { clip: "hop", eyes: "eye-happy", mouth: "mouth-open", blink: false };

type Pose = ReturnType<typeof evaluatePuppetPose>;
type Point = readonly [number, number];

function mix(from: Pose, to: Pose, t: number): Pose {
  const eased = 1 - (1 - t) ** 3;
  const pose = { ...to };
  for (const key of Object.keys(pose) as (keyof Pose)[]) pose[key] = from[key] + (to[key] - from[key]) * eased;
  return pose;
}

export async function createGeChan(): Promise<PaintedGeChan> {
  const response = await fetch(MANIFEST);
  if (!response.ok) throw new Error(`Failed to load puppet manifest (${response.status})`);
  const manifest = (await response.json()) as GeChanPuppetManifest;
  // The art is several times its size on screen: mipmaps keep it from shimmering.
  const load = (src: string) => Assets.load<Texture>({ src, data: { autoGenerateMipmaps: true } });
  const [atlas, faces] = await Promise.all([load(manifest.image), load(manifest.faceAtlas)]);

  const owned: Texture[] = [];
  const cut = (from: Texture, x: number, y: number, width: number, height: number) => {
    const texture = new Texture({ source: from.source, frame: new Rectangle(x, y, width, height) });
    owned.push(texture);
    return texture;
  };
  /** A sprite covering a box of the reference drawing, placed from its parent's pivot. */
  const boxed = (texture: Texture, [x0, y0, x1, y1]: readonly [number, number, number, number], pivot: Point) => {
    const sprite = new Sprite(texture);
    sprite.position.set(x0 - pivot[0], y0 - pivot[1]);
    sprite.setSize(x1 - x0, y1 - y0);
    sprite.tint = TINT;
    return sprite;
  };
  const part = (name: string, pivot: Point = manifest.parts[name].pivot) => {
    const { atlas: [x, y, width, height], refBbox } = manifest.parts[name];
    return boxed(cut(atlas, x, y, width, height), refBbox, pivot);
  };
  const joint = (parent: Point, at: Point, ...children: Container[]) => {
    const container = new Container();
    container.position.set(at[0] - parent[0], at[1] - parent[1]);
    container.addChild(...children);
    return container;
  };

  const cells = new Map<GeChanFaceCell, Texture>();
  const cell = (name: GeChanFaceCell) => {
    let texture = cells.get(name);
    if (!texture) {
      const { u, v, w, h } = GE_CHAN_ATLAS_UV[name];
      texture = cut(faces, u * faces.width, v * faces.height, w * faces.width, h * faces.height);
      cells.set(name, texture);
    }
    return texture;
  };

  const { feet, bodyPivot, headPivot, parts } = manifest;
  const legR = joint(feet, parts.leg_r.pivot, part("leg_r"));
  const legL = joint(feet, parts.leg_l.pivot, part("leg_l"));
  const armR = joint(bodyPivot, parts.arm_r_brush.pivot, part("arm_r_brush"));
  const armL = joint(bodyPivot, parts.arm_l.pivot, part("arm_l"));
  const charm = joint(bodyPivot, parts.charm.pivot, part("charm"));
  const sproutL = joint(headPivot, parts.sprout_l.pivot, part("sprout_l"));
  const sproutR = joint(headPivot, parts.sprout_r.pivot, part("sprout_r"));
  const eyes = boxed(cell(IDLE.eyes), manifest.eyeBox, headPivot);
  const mouth = boxed(cell(IDLE.mouth), manifest.mouthBox, headPivot);
  // Draw order is child order: arms behind the jacket, the fringe over the face.
  const head = joint(bodyPivot, headPivot, sproutL, sproutR, part("head_base", headPivot), eyes, mouth, part("bangs_front", headPivot));
  const body = joint(feet, bodyPivot, armR, armL, part("torso_skirt", bodyPivot), charm, head);

  const rig = new Container();
  rig.addChild(legR, legL, body);
  const sized = new Container();
  sized.scale.set(HEIGHT / manifest.heightPx);
  sized.addChild(rig);
  const view = new Container();
  view.addChild(sized);

  // The pose function speaks the 3D stage's units, y up and counterclockwise.
  const px = manifest.heightPx / manifest.worldHeight;
  const bodyY = body.position.y;
  const headY = head.position.y;
  const apply = (pose: Pose) => {
    rig.position.y = -pose.rootY * px;
    rig.scale.set(pose.rootScaleX, pose.rootScaleY);
    body.position.y = bodyY - pose.bodyY * px;
    body.rotation = -pose.bodyRot;
    head.position.y = headY - pose.headY * px;
    head.rotation = -pose.headRot;
    armR.rotation = -pose.armRRot;
    armL.rotation = -pose.armLRot;
    sproutL.rotation = -pose.sproutLRot;
    sproutR.rotation = -pose.sproutRRot;
    charm.rotation = -pose.charmRot;
    legR.rotation = -pose.legRRot;
    legL.rotation = -pose.legLRot;
  };

  let progress: number | null = null;
  let cheering = false;
  let playing: GeChanExpression | null = null;
  let shown = evaluatePuppetPose(IDLE.clip, 0, false);
  let blend: { from: Pose; since: number } | null = null;
  apply(shown);

  return {
    view,
    setHop(next) {
      progress = next;
    },
    setCheer(on) {
      cheering = on;
    },
    update(time, animated) {
      const expression = progress !== null ? HOP : cheering ? CHEER : IDLE;
      if (expression !== playing) {
        // The first pose is taken at once; later changes ease across.
        blend = playing && animated ? { from: shown, since: time } : null;
        playing = expression;
      }
      let pose =
        progress !== null
          ? evaluatePuppetPose(HOP.clip, progress * HOP_PERIOD, animated)
          : evaluatePuppetPose(expression.clip, time, animated);
      if (blend) {
        const t = Math.min(1, Math.max(0, (time - blend.since) / BLEND_SECONDS));
        if (t < 1 && animated) pose = mix(blend.from, pose, t);
        else blend = null;
      }
      shown = pose;
      apply(pose);
      const face = faceAtTime(expression, time, animated);
      eyes.texture = cell(face.eyes);
      mouth.texture = cell(face.mouth);
    },
    destroy() {
      view.destroy({ children: true });
      // The cuts only: the sheets belong to the asset cache.
      for (const texture of owned) texture.destroy(false);
    },
  };
}
