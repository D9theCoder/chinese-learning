import {
  Color,
  CustomBlending,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  SRGBColorSpace,
  SrcAlphaFactor,
  Texture,
  TextureLoader,
} from "three";
import { geChanArt } from "@/lib/express/world/art";
import {
  faceAtTime,
  GE_CHAN_ATLAS_UV,
  type GeChanClip,
  type GeChanExpression,
  type GeChanEyes,
  type GeChanMouth,
} from "@/lib/express/world/ge-chan-pose";
import {
  GE_CHAN_PUPPET,
  GE_CHAN_ROOT,
  jointPivot,
  type GeChanJoint,
  type GeChanJointName,
  type GeChanNode,
  type GeChanPose,
} from "@/lib/express/world/ge-chan-structure";

/**
 * Ge-chan's 2D layered anime-chibi puppet (Spine/Live2D-style hierarchical rig).
 *
 * Driven directly by the generated Honkai-chibi illustration atlas
 * (`public/world/cast/ge-chan-puppet.webp` + `.json`) and the 4x4 expression
 * atlas (`public/world/models/ge-chan-face-atlas.png`), with natural anime
 * breathing, squash-and-stretch, phase-lagged head/sprout/charm follow-through,
 * smooth pose crossfading, periodic blinking, and lip-synced talking.
 */

export type PuppetPartSpec = {
  atlas: readonly [number, number, number, number];
  refBbox: readonly [number, number, number, number];
  pivot: readonly [number, number];
};

export type GeChanPuppetManifest = {
  image: string;
  faceAtlas: string;
  atlasWidth: number;
  atlasHeight: number;
  refWidth: number;
  refHeight: number;
  feet: readonly [number, number];
  heightPx: number;
  worldHeight: number;
  bodyPivot: readonly [number, number];
  headPivot: readonly [number, number];
  eyeBox: readonly [number, number, number, number];
  mouthBox: readonly [number, number, number, number];
  parts: Readonly<Record<string, PuppetPartSpec>>;
};

export type GeChanPuppetAssets = {
  manifest: GeChanPuppetManifest;
  puppetTexture: Texture;
  faceTexture: Texture;
};

type PoseState = GeChanPose;

export type GeChanPuppet = {
  root: Group;
  /** Every joint of the structure, with how the pose moves it. */
  joints: readonly { group: Group; baseY: number; spec: GeChanJoint }[];
  eyesMap: Texture;
  mouthMap: Texture;
  expression: GeChanExpression;
  activeClip: GeChanClip;
  lastEyes: GeChanEyes | null;
  lastMouth: GeChanMouth | null;
  currentPose: PoseState;
  fromPose: PoseState | null;
  blendElapsed: number;
  clipTime: number;
  lastTime: number | null;
};

/** How far joints and layers sit in front of their parent, so the perspective camera sees them apart. */
const JOINT_DEPTH: Partial<Record<GeChanJointName, number>> = { legR: -0.018, legL: -0.018, armR: -0.008, armL: -0.008, charm: 0.01, head: 0.02, sproutL: -0.004, sproutR: -0.004 };
const LAYER_DEPTH: Readonly<Record<string, number>> = { face_eyes: 0.006, face_mouth: 0.006, bangs_front: 0.012 };

const DEG = Math.PI / 180;
const BLEND_DURATION = 0.22;
const PUPPET_MANIFEST_URL: string = geChanArt.manifest;

const textureLoader = new TextureLoader();
let cachedAssets: Promise<GeChanPuppetAssets> | null = null;

function configureTexture(tex: Texture, flipY: boolean) {
  tex.colorSpace = SRGBColorSpace;
  tex.flipY = flipY;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Loads and caches the puppet manifest, layered part atlas, and face expression atlas. */
export function loadGeChanPuppet(url = PUPPET_MANIFEST_URL): Promise<GeChanPuppetAssets> {
  if (!cachedAssets) {
    cachedAssets = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Failed to load puppet manifest (${res.status})`);
      const manifest = (await res.json()) as GeChanPuppetManifest;
      const [puppetTexture, faceTexture] = await Promise.all([
        textureLoader.loadAsync(manifest.image).then((t) => configureTexture(t, true)),
        // Face atlas uses glTF top-down UV coordinates matching GE_CHAN_ATLAS_UV (`flipY = false`).
        textureLoader.loadAsync(manifest.faceAtlas).then((t) => configureTexture(t, false)),
      ]);
      return { manifest, puppetTexture, faceTexture };
    })();
    cachedAssets.catch(() => {
      cachedAssets = null;
    });
  }
  return cachedAssets;
}

function makeSpriteMaterial(map: Texture, tint = "#ffffff"): MeshBasicMaterial {
  // Porter-Duff source-over alpha so semi-transparent soft edges & cheek blush
  // never punch an alpha hole in offscreen WebGLRenderTargets.
  return new MeshBasicMaterial({
    map,
    color: new Color(tint),
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: CustomBlending,
    blendSrc: SrcAlphaFactor,
    blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneMinusSrcAlphaFactor,
  });
}

function makeAtlasPlane(
  manifest: GeChanPuppetManifest,
  part: PuppetPartSpec,
  scale: number,
  pivotX: number,
  pivotY: number,
): PlaneGeometry {
  const [x0, y0, x1, y1] = part.refBbox;
  const w = (x1 - x0) * scale;
  const h = (y1 - y0) * scale;
  const geom = new PlaneGeometry(w, h);

  // Offset geometry relative to the group's pivot (screen Y points down, Three.js Y points up).
  const cx = (0.5 * (x0 + x1) - pivotX) * scale;
  const cy = (pivotY - 0.5 * (y0 + y1)) * scale;
  geom.translate(cx, cy, 0);

  // Sub-rect UVs inside the packed puppet atlas (with 0.5px inset to avoid edge bleed).
  const [ax, ay, aw, ah] = part.atlas;
  const u0 = (ax + 0.5) / manifest.atlasWidth;
  const u1 = (ax + aw - 0.5) / manifest.atlasWidth;
  const vTop = 1 - (ay + 0.5) / manifest.atlasHeight;
  const vBot = 1 - (ay + ah - 0.5) / manifest.atlasHeight;
  const uv = geom.attributes.uv;
  // PlaneGeometry vertex order: 0=top-left, 1=top-right, 2=bottom-left, 3=bottom-right.
  uv.setXY(0, u0, vTop);
  uv.setXY(1, u1, vTop);
  uv.setXY(2, u0, vBot);
  uv.setXY(3, u1, vBot);
  uv.needsUpdate = true;
  return geom;
}

function makeFacePlane(
  box: readonly [number, number, number, number],
  pivot: readonly [number, number],
  scale: number,
): PlaneGeometry {
  const [x0, y0, x1, y1] = box;
  const w = (x1 - x0) * scale;
  const h = (y1 - y0) * scale;
  const geom = new PlaneGeometry(w, h);
  const cx = (0.5 * (x0 + x1) - pivot[0]) * scale;
  const cy = (pivot[1] - 0.5 * (y0 + y1)) * scale;
  geom.translate(cx, cy, 0);

  // With flipY = false on faceTexture, V=0 is image top and V=1 is image bottom.
  const uv = geom.attributes.uv;
  uv.setXY(0, 0, 0);
  uv.setXY(1, 1, 0);
  uv.setXY(2, 0, 1);
  uv.setXY(3, 1, 1);
  uv.needsUpdate = true;
  return geom;
}

function applyFaceCell(map: Texture, cell: keyof typeof GE_CHAN_ATLAS_UV) {
  const rect = GE_CHAN_ATLAS_UV[cell];
  map.repeat.set(rect.w, rect.h);
  map.offset.set(rect.u, rect.v);
}

function restPose(): PoseState {
  return {
    rootY: 0,
    rootScaleX: 1,
    rootScaleY: 1,
    bodyY: 0,
    bodyRot: 0,
    headY: 0,
    headRot: 0,
    armRRot: 0,
    armLRot: 0,
    sproutLRot: 0,
    sproutRRot: 0,
    charmRot: 0,
    legRRot: 0,
    legLRot: 0,
  };
}

function lerpPose(a: PoseState, b: PoseState, t: number): PoseState {
  const u = 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
  const mix = (x: number, y: number) => x + (y - x) * u;
  return {
    rootY: mix(a.rootY, b.rootY),
    rootScaleX: mix(a.rootScaleX, b.rootScaleX),
    rootScaleY: mix(a.rootScaleY, b.rootScaleY),
    bodyY: mix(a.bodyY, b.bodyY),
    bodyRot: mix(a.bodyRot, b.bodyRot),
    headY: mix(a.headY, b.headY),
    headRot: mix(a.headRot, b.headRot),
    armRRot: mix(a.armRRot, b.armRRot),
    armLRot: mix(a.armLRot, b.armLRot),
    sproutLRot: mix(a.sproutLRot, b.sproutLRot),
    sproutRRot: mix(a.sproutRRot, b.sproutRRot),
    charmRot: mix(a.charmRot, b.charmRot),
    legRRot: mix(a.legRRot, b.legRRot),
    legLRot: mix(a.legLRot, b.legLRot),
  };
}

/**
 * Evaluates natural anime-chibi hierarchical motion for each clip at `time` seconds.
 * Uses multi-harmonic breathing, volume-preserving squash-and-stretch, and
 * phase-lagged secondary motion on the head, leaf sprouts, and lantern charm.
 */
export function evaluatePuppetPose(clip: GeChanClip, time: number, animated: boolean): PoseState {
  if (!animated || !Number.isFinite(time)) {
    // Expressive static rest frames when reduced motion is active or paused at t=0.
    if (clip === "cheer") {
      return {
        ...restPose(),
        rootY: 0.025,
        bodyRot: -2.2 * DEG,
        headRot: 4.0 * DEG,
        armRRot: -48 * DEG,
        armLRot: 50 * DEG,
        sproutLRot: -10 * DEG,
        sproutRRot: 10 * DEG,
        charmRot: -12 * DEG,
        legRRot: -6 * DEG,
        legLRot: 6 * DEG,
      };
    }
    if (clip === "wave") {
      return {
        ...restPose(),
        bodyRot: -2.0 * DEG,
        headRot: 4.5 * DEG,
        armRRot: -8 * DEG,
        armLRot: 66 * DEG,
        sproutLRot: -5 * DEG,
        sproutRRot: 7 * DEG,
        charmRot: -8 * DEG,
      };
    }
    if (clip === "worried") {
      return {
        ...restPose(),
        bodyY: -0.012,
        bodyRot: 1.8 * DEG,
        headRot: -5.5 * DEG,
        armRRot: 9 * DEG,
        armLRot: -9 * DEG,
        sproutLRot: 16 * DEG,
        sproutRRot: -16 * DEG,
        charmRot: 6 * DEG,
      };
    }
    return restPose();
  }

  const t = Math.max(0, time);

  if (clip === "cheer") {
    // Energetic anime double-bounce celebration (~1.25s period).
    const period = 1.25;
    const phase = ((t % period) / period) * Math.PI * 2;
    const rawHop = Math.sin(phase);
    const air = Math.max(0, rawHop);
    const jump = Math.pow(air, 0.85);
    const crouch = Math.max(0, -rawHop);
    const sway = Math.sin(t * 2.55);
    const lagHead = Math.sin((t - 0.1) * 2.55);
    const lagBounce = Math.sin(phase - 0.55);

    const stretch = 1 + jump * 0.042 - crouch * 0.045;
    return {
      rootY: jump * 0.088 - crouch * 0.012,
      rootScaleX: 1 / Math.sqrt(stretch),
      rootScaleY: stretch,
      bodyY: jump * 0.012,
      bodyRot: sway * 3.6 * DEG,
      headY: -crouch * 0.006 + jump * 0.008,
      headRot: (lagHead * 5.5 + sway * 1.5) * DEG,
      armRRot: (-42 - jump * 12 - Math.sin(phase * 2) * 4) * DEG,
      armLRot: (44 + jump * 13 + Math.cos(phase * 2) * 5) * DEG,
      sproutLRot: (-9 - Math.max(0, lagBounce) * 10 + sway * 3) * DEG,
      sproutRRot: (9 + Math.max(0, lagBounce) * 10 + sway * 3) * DEG,
      charmRot: (-sway * 13 - lagBounce * 8) * DEG,
      legRRot: -jump * 9.5 * DEG,
      legLRot: jump * 9.5 * DEG,
    };
  }

  if (clip === "wave") {
    // Warm cheerful side-to-side sway with expressive left-hand wave.
    const w = (Math.PI * 2) / 1.7;
    const sway = Math.sin(t * w);
    const bob = Math.abs(Math.sin(t * w));
    const waveHand = Math.sin(t * w * 2.0 + 0.35);
    const lagHead = Math.sin((t - 0.13) * w);
    const lagSprout = Math.sin((t - 0.22) * w);

    const stretch = 1 + bob * 0.018;
    return {
      rootY: 0,
      rootScaleX: 1 / Math.sqrt(stretch),
      rootScaleY: stretch,
      bodyY: bob * 0.015,
      bodyRot: (-1.5 + sway * 3.0) * DEG,
      headY: bob * 0.005,
      headRot: (4.2 + lagHead * 3.2) * DEG,
      armRRot: (-10 - bob * 6) * DEG,
      armLRot: (64 + waveHand * 15) * DEG,
      sproutLRot: (-5 + lagSprout * 6) * DEG,
      sproutRRot: (7 + lagSprout * 6 + waveHand * 2.5) * DEG,
      charmRot: (-6 - lagSprout * 9) * DEG,
      legRRot: 0,
      legLRot: 0,
    };
  }

  if (clip === "worried") {
    // Gentle shy slump, drooping leaf sprouts, nervous micro-sway.
    const w = (Math.PI * 2) / 2.4;
    const sway = Math.sin(t * w);
    const breath = Math.sin(t * w * 2.0);
    const quiver = Math.sin(t * 7.5) * 0.6;
    const lag = Math.sin((t - 0.16) * w);

    const stretch = 0.985 + breath * 0.008;
    return {
      rootY: 0,
      rootScaleX: 1 / Math.sqrt(stretch),
      rootScaleY: stretch,
      bodyY: -0.012 + breath * 0.005,
      bodyRot: (1.5 + sway * 2.0) * DEG,
      headY: -0.005 + breath * 0.003,
      headRot: (-5.0 + lag * 2.6) * DEG,
      armRRot: (9 + breath * 2.5 + quiver) * DEG,
      armLRot: (-9 - breath * 2.5 - quiver) * DEG,
      sproutLRot: (16 + lag * 3.0 + quiver * 1.4) * DEG,
      sproutRRot: (-16 + lag * 3.0 - quiver * 1.4) * DEG,
      charmRot: (4 - lag * 5.5) * DEG,
      legRRot: 0,
      legLRot: 0,
    };
  }

  if (clip === "talk") {
    // Expressive storytelling nods & alternating brush/hand gestures.
    const w = (Math.PI * 2) / 1.45;
    const nod = Math.sin(t * w * 2.0);
    const sway = Math.sin(t * w);
    const gesture = Math.sin(t * w + 0.6);
    const lag = Math.sin((t - 0.14) * w);

    const stretch = 1 + Math.max(0, nod) * 0.016;
    return {
      rootY: 0,
      rootScaleX: 1 / Math.sqrt(stretch),
      rootScaleY: stretch,
      bodyY: Math.max(0, nod) * 0.012,
      bodyRot: sway * 2.2 * DEG,
      headY: nod * 0.006,
      headRot: (lag * 4.2 + nod * 1.5) * DEG,
      armRRot: (-12 - Math.max(0, gesture) * 18) * DEG,
      armLRot: (10 + Math.max(0, -gesture) * 20) * DEG,
      sproutLRot: (-4 + lag * 5.0 - nod * 2.0) * DEG,
      sproutRRot: (4 + lag * 5.0 + nod * 2.0) * DEG,
      charmRot: -lag * 7.5 * DEG,
      legRRot: 0,
      legLRot: 0,
    };
  }

  if (clip === "hop") {
    // Crisp joyful pad-to-pad leap cycle (~0.6s).
    const period = 0.6;
    const u = (t % period) / period;
    const arc = Math.sin(u * Math.PI);
    const squash = u < 0.15 ? -0.06 * (1 - u / 0.15) : u > 0.85 ? -0.05 * ((u - 0.85) / 0.15) : arc * 0.055;
    const stretch = 1 + squash;
    return {
      rootY: 0,
      rootScaleX: 1 / Math.sqrt(stretch),
      rootScaleY: stretch,
      bodyY: arc * 0.02,
      bodyRot: Math.sin(u * Math.PI * 2) * 3.5 * DEG,
      headY: arc * 0.008,
      headRot: Math.sin((u - 0.1) * Math.PI * 2) * 4.0 * DEG,
      armRRot: (-14 - arc * 32) * DEG,
      armLRot: (14 + arc * 34) * DEG,
      sproutLRot: (-4 - arc * 12) * DEG,
      sproutRRot: (4 + arc * 12) * DEG,
      charmRot: -arc * 16 * DEG,
      legRRot: -arc * 13 * DEG,
      legLRot: arc * 13 * DEG,
    };
  }

  // Default: organic, cozy anime breathing `idle` (~3.2s cycle) + playful leaf-sprout twitch!
  const breathW = (Math.PI * 2) / 3.2;
  const swayW = (Math.PI * 2) / 4.8;
  const breath = 0.5 - 0.5 * Math.cos(t * breathW); // smooth 0..1 breath
  const breathLag = 0.5 - 0.5 * Math.cos(Math.max(0, t - 0.16) * breathW);
  const sway = Math.sin(t * swayW) + 0.25 * Math.sin(t * swayW * 2.0 + 0.5);
  const swayHead = Math.sin((t - 0.15) * swayW);
  const swayLag = Math.sin((t - 0.26) * swayW);

  // Cute brief leaf-sprout ear-twitch every 4.6 seconds (just like Honkai/Blue Archive chibis!)
  const twitchCycle = t % 4.6;
  const twitch =
    twitchCycle > 3.6 && twitchCycle < 4.05
      ? Math.sin(((twitchCycle - 3.6) / 0.45) * Math.PI * 2) * 6.5
      : 0;

  const stretch = 1 + (breath - 0.5) * 0.022;
  return {
    rootY: 0,
    rootScaleX: 1 / Math.sqrt(stretch),
    rootScaleY: stretch,
    bodyY: breath * 0.011,
    bodyRot: sway * 1.45 * DEG,
    headY: breathLag * 0.005,
    headRot: swayHead * 2.5 * DEG,
    armRRot: (-2.5 - breath * 3.5 + sway * 1.2) * DEG,
    armLRot: (2.5 + breath * 3.5 + sway * 1.2) * DEG,
    sproutLRot: (-breathLag * 4.0 + swayLag * 2.8 - twitch) * DEG,
    sproutRRot: (breathLag * 4.0 + swayLag * 2.8 + twitch * 0.7) * DEG,
    charmRot: (-swayLag * 4.2 - (breath - breathLag) * 10) * DEG,
    legRRot: 0,
    legLRot: 0,
  };
}

function applyPose(puppet: GeChanPuppet, pose: PoseState) {
  puppet.root.position.y = pose[GE_CHAN_ROOT.lift];
  puppet.root.scale.set(pose[GE_CHAN_ROOT.scaleX], pose[GE_CHAN_ROOT.scaleY], 1);
  for (const { group, baseY, spec } of puppet.joints) {
    group.position.y = baseY + (spec.lift ? pose[spec.lift] : 0);
    group.rotation.z = pose[spec.turn];
  }
}

/** Instantiates a fresh hierarchical 2D Ge-chan puppet sharing the cached atlas textures. */
export function createGeChanPuppet(
  assets: GeChanPuppetAssets,
  initial: GeChanExpression,
  disposables: { dispose(): void }[],
  options: { tint?: string } = {},
): GeChanPuppet {
  const { manifest, puppetTexture, faceTexture } = assets;
  const scale = manifest.worldHeight / manifest.heightPx;
  const [feetX, feetY] = manifest.feet;
  const toWorld = (px: number, py: number): [number, number] => [(px - feetX) * scale, (feetY - py) * scale];

  const tint = options.tint ?? "#ffffff";
  const bodyMat = makeSpriteMaterial(puppetTexture, tint);
  disposables.push(bodyMat);

  // Owned Texture wrappers for eyes & mouth so UV offsets never collide across instances.
  const eyesMap = faceTexture.clone();
  eyesMap.needsUpdate = true;
  const mouthMap = faceTexture.clone();
  mouthMap.needsUpdate = true;
  const eyesMat = makeSpriteMaterial(eyesMap, tint);
  const mouthMat = makeSpriteMaterial(mouthMap, tint);
  disposables.push(eyesMap, mouthMap, eyesMat, mouthMat);

  const root = new Group();
  root.name = "GeChanPuppet";

  const joints: { group: Group; baseY: number; spec: GeChanJoint }[] = [];
  // Draw order follows the structure's list, depth first.
  let order = 0;
  const add = (parent: Group, pivot: readonly [number, number], node: GeChanNode) => {
    if ("joint" in node) {
      const group = new Group();
      const at = jointPivot(manifest, node);
      const [x, y] = toWorld(at[0], at[1]);
      const [px, py] = toWorld(pivot[0], pivot[1]);
      group.position.set(x - px, y - py, JOINT_DEPTH[node.joint] ?? 0);
      parent.add(group);
      joints.push({ group, baseY: y - py, spec: node });
      for (const child of node.children) add(group, at, child);
      return;
    }
    const geometry = "part" in node
      ? makeAtlasPlane(manifest, manifest.parts[node.part], scale, pivot[0], pivot[1])
      : makeFacePlane(node.face === "eyes" ? manifest.eyeBox : manifest.mouthBox, pivot, scale);
    disposables.push(geometry);
    const mesh = new Mesh(geometry, "part" in node ? bodyMat : node.face === "eyes" ? eyesMat : mouthMat);
    mesh.name = "part" in node ? node.part : `face_${node.face}`;
    mesh.position.z = LAYER_DEPTH[mesh.name] ?? 0;
    mesh.renderOrder = ++order;
    parent.add(mesh);
  };
  for (const node of GE_CHAN_PUPPET) add(root, manifest.feet, node);

  const puppet: GeChanPuppet = {
    root,
    joints,
    eyesMap,
    mouthMap,
    expression: initial,
    activeClip: initial.clip,
    lastEyes: null,
    lastMouth: null,
    currentPose: restPose(),
    fromPose: null,
    blendElapsed: BLEND_DURATION,
    clipTime: 0,
    lastTime: null,
  };
  setGeChanPuppetExpression(puppet, initial, { instant: true, time: 0 });
  return puppet;
}

/** Switches Ge-chan's target expression and begins a smooth 0.22s pose crossfade. */
export function setGeChanPuppetExpression(
  puppet: GeChanPuppet,
  next: GeChanExpression,
  options: { instant?: boolean; time?: number } = {},
) {
  puppet.expression = next;
  if (puppet.activeClip !== next.clip) {
    if (options.instant) {
      puppet.fromPose = null;
      puppet.blendElapsed = BLEND_DURATION;
    } else {
      puppet.fromPose = { ...puppet.currentPose };
      puppet.blendElapsed = 0;
    }
    puppet.activeClip = next.clip;
    puppet.clipTime = 0;
  }

  const face = faceAtTime(next, options.time ?? 0, false);
  if (puppet.lastEyes !== face.eyes) {
    applyFaceCell(puppet.eyesMap, face.eyes);
    puppet.lastEyes = face.eyes;
  }
  if (puppet.lastMouth !== face.mouth) {
    applyFaceCell(puppet.mouthMap, face.mouth);
    puppet.lastMouth = face.mouth;
  }
  if (options.instant) {
    const target = evaluatePuppetPose(puppet.activeClip, options.time ?? 0, false);
    puppet.currentPose = target;
    applyPose(puppet, target);
  }
}

/** Advances or deterministically samples Ge-chan's 2D layered puppet at `time` seconds. */
export function animateGeChanPuppet(
  puppet: GeChanPuppet,
  time: number,
  options: { animated: boolean; deterministic: boolean },
) {
  const { animated, deterministic } = options;
  let target: PoseState;
  if (deterministic || !animated) {
    const sampleTime = animated ? Math.max(0, time) : 0;
    target = evaluatePuppetPose(puppet.activeClip, sampleTime, animated);
    puppet.fromPose = null;
    puppet.blendElapsed = BLEND_DURATION;
    puppet.clipTime = sampleTime;
    puppet.lastTime = sampleTime;
  } else {
    const dt = puppet.lastTime === null ? 0 : Math.max(0, Math.min(0.1, time - puppet.lastTime));
    puppet.lastTime = time;
    puppet.clipTime += dt;
    const raw = evaluatePuppetPose(puppet.activeClip, puppet.clipTime, true);
    if (puppet.fromPose && puppet.blendElapsed < BLEND_DURATION) {
      puppet.blendElapsed = Math.min(BLEND_DURATION, puppet.blendElapsed + dt);
      target = lerpPose(puppet.fromPose, raw, puppet.blendElapsed / BLEND_DURATION);
      if (puppet.blendElapsed >= BLEND_DURATION) puppet.fromPose = null;
    } else {
      target = raw;
    }
  }

  puppet.currentPose = target;
  applyPose(puppet, target);

  const face = faceAtTime(puppet.expression, time, animated);
  if (puppet.lastEyes !== face.eyes) {
    applyFaceCell(puppet.eyesMap, face.eyes);
    puppet.lastEyes = face.eyes;
  }
  if (puppet.lastMouth !== face.mouth) {
    applyFaceCell(puppet.mouthMap, face.mouth);
    puppet.lastMouth = face.mouth;
  }
}
