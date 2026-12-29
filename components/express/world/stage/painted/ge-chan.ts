import { Assets, Container, Rectangle, Sprite, Texture } from "pixi.js";
import { geChanArt } from "@/lib/express/world/art";
import { faceAtTime, GE_CHAN_ATLAS_UV, type GeChanExpression, type GeChanFaceCell } from "@/lib/express/world/ge-chan-pose";
import { GE_CHAN_PUPPET, GE_CHAN_ROOT, jointPivot, type GeChanJoint, type GeChanNode } from "@/lib/express/world/ge-chan-structure";
import { evaluatePuppetPose, type GeChanPuppetManifest } from "../ge-chan-puppet";
import type { PaintedGeChan } from "./types";

// The same layered puppet as the three.js stage (`ge-chan-puppet.ts`): one
// structure, manifest, face atlas and pose function, built of PixiJS containers.

/** Ge-chan's height on the trail, in CSS px. */
const HEIGHT = 96;
/** A warm touch so the clean illustration sits in the dusk light. */
const TINT = 0xfff3e6;
const HOP_PERIOD = 0.6;

const IDLE: GeChanExpression = { clip: "idle", eyes: "eye-neutral", mouth: "mouth-smile", blink: true };
const CHEER: GeChanExpression = { clip: "cheer", eyes: "eye-happy", mouth: "mouth-open", blink: false };
const HOP: GeChanExpression = { clip: "hop", eyes: "eye-happy", mouth: "mouth-open", blink: false };

type Pose = ReturnType<typeof evaluatePuppetPose>;
type Point = readonly [number, number];

export async function createGeChan(): Promise<PaintedGeChan> {
  const response = await fetch(geChanArt.manifest);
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
  const part = (name: string, pivot: Point) => {
    const { atlas: [x, y, width, height], refBbox } = manifest.parts[name];
    return boxed(cut(atlas, x, y, width, height), refBbox, pivot);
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

  const rig = new Container();
  const joints: { container: Container; baseY: number; spec: GeChanJoint }[] = [];
  const face: Partial<Record<"eyes" | "mouth", Sprite>> = {};
  // Draw order is child order, as the structure lists it.
  const add = (parent: Container, pivot: Point, node: GeChanNode) => {
    if ("joint" in node) {
      const container = new Container();
      const at = jointPivot(manifest, node);
      container.position.set(at[0] - pivot[0], at[1] - pivot[1]);
      parent.addChild(container);
      joints.push({ container, baseY: container.position.y, spec: node });
      for (const child of node.children) add(container, at, child);
    } else if ("part" in node) {
      parent.addChild(part(node.part, pivot));
    } else {
      const eyes = node.face === "eyes";
      const sprite = boxed(cell(eyes ? IDLE.eyes : IDLE.mouth), eyes ? manifest.eyeBox : manifest.mouthBox, pivot);
      face[node.face] = sprite;
      parent.addChild(sprite);
    }
  };
  for (const node of GE_CHAN_PUPPET) add(rig, manifest.feet, node);

  const sized = new Container();
  sized.scale.set(HEIGHT / manifest.heightPx);
  sized.addChild(rig);
  const view = new Container();
  view.addChild(sized);

  // The pose speaks world units, y up and counterclockwise.
  const px = manifest.heightPx / manifest.worldHeight;
  const apply = (pose: Pose) => {
    rig.position.y = -pose[GE_CHAN_ROOT.lift] * px;
    rig.scale.set(pose[GE_CHAN_ROOT.scaleX], pose[GE_CHAN_ROOT.scaleY]);
    for (const { container, baseY, spec } of joints) {
      container.position.y = baseY - (spec.lift ? pose[spec.lift] * px : 0);
      container.rotation = -pose[spec.turn];
    }
  };

  let progress: number | null = null;
  let cheering = false;
  apply(evaluatePuppetPose(IDLE.clip, 0, false));

  return {
    view,
    setHop(next) {
      progress = next;
    },
    setCheer(on) {
      cheering = on;
    },
    update(time, animated) {
      // Poses change at once. An eased change would run on the stage clock, which
      // stands still on software renderers and with ambient motion off.
      const expression = progress !== null ? HOP : cheering ? CHEER : IDLE;
      apply(
        progress !== null
          ? evaluatePuppetPose(HOP.clip, progress * HOP_PERIOD, animated)
          : evaluatePuppetPose(expression.clip, time, animated),
      );
      const cells = faceAtTime(expression, time, animated);
      face.eyes!.texture = cell(cells.eyes);
      face.mouth!.texture = cell(cells.mouth);
    },
    destroy() {
      view.destroy({ children: true });
      // The cuts only: the sheets belong to the asset cache, which keeps the
      // images. Their copies on the GPU go with the stage.
      for (const texture of owned) texture.destroy(false);
      atlas.source.unload();
      faces.source.unload();
    },
  };
}
