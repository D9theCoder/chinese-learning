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
import {
  faceAtTime,
  GE_CHAN_ATLAS_UV,
  type GeChanClip,
  type GeChanExpression,
  type GeChanEyes,
  type GeChanMouth,
} from "@/lib/express/world/ge-chan-pose";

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

type PoseState = {
  rootY: number;
  rootScaleX: number;
  rootScaleY: number;
  bodyY: number;
  bodyRot: number;
  headY: number;
  headRot: number;
  armRRot: number;
  armLRot: number;
  sproutLRot: number;
  sproutRRot: number;
  charmRot: number;
  legRRot: number;
  legLRot: number;
};

export type GeChanPuppet = {
  root: Group;
  body: Group;
  head: Group;
  armR: Group;
  armL: Group;
  sproutL: Group;
  sproutR: Group;
  charm: Group;
  legR: Group;
  legL: Group;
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

const DEG = Math.PI / 180;
const BLEND_DURATION = 0.22;
const PUPPET_MANIFEST_URL = "/world/cast/ge-chan-puppet.json";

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
  puppet.root.position.y = pose.rootY;
  puppet.root.scale.set(pose.rootScaleX, pose.rootScaleY, 1);

  puppet.body.position.y = puppet.body.userData.baseY + pose.bodyY;
  puppet.body.rotation.z = pose.bodyRot;

  puppet.head.position.y = puppet.head.userData.baseY + pose.headY;
  puppet.head.rotation.z = pose.headRot;

  puppet.armR.rotation.z = pose.armRRot;
  puppet.armL.rotation.z = pose.armLRot;
  puppet.sproutL.rotation.z = pose.sproutLRot;
  puppet.sproutR.rotation.z = pose.sproutRRot;
  puppet.charm.rotation.z = pose.charmRot;
  puppet.legR.rotation.z = pose.legRRot;
  puppet.legL.rotation.z = pose.legLRot;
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

  const addPart = (parent: Group, name: string, z: number, renderOrder: number, pivotPx?: readonly [number, number]) => {
    const spec = manifest.parts[name];
    const piv = pivotPx ?? spec.pivot;
    const geom = makeAtlasPlane(manifest, spec, scale, piv[0], piv[1]);
    disposables.push(geom);
    const mesh = new Mesh(geom, bodyMat);
    mesh.name = name;
    mesh.position.z = z;
    mesh.renderOrder = renderOrder;
    parent.add(mesh);
    return mesh;
  };

  // Legs (attached directly to root at hip pivots so feet stay planted while torso breathes)
  const legR = new Group();
  const [lrx, lry] = toWorld(manifest.parts.leg_r.pivot[0], manifest.parts.leg_r.pivot[1]);
  legR.position.set(lrx, lry, -0.018);
  addPart(legR, "leg_r", 0, 1);
  root.add(legR);

  const legL = new Group();
  const [llx, lly] = toWorld(manifest.parts.leg_l.pivot[0], manifest.parts.leg_l.pivot[1]);
  legL.position.set(llx, lly, -0.018);
  addPart(legL, "leg_l", 0, 1);
  root.add(legL);

  // Body (pelvis pivot)
  const body = new Group();
  const [bx, by] = toWorld(manifest.bodyPivot[0], manifest.bodyPivot[1]);
  body.position.set(bx, by, 0);
  body.userData.baseY = by;
  root.add(body);

  // Arms behind torso jacket so shoulders rotate smoothly from behind the drawn jacket seam
  const armR = new Group();
  const [arx, ary] = toWorld(manifest.parts.arm_r_brush.pivot[0], manifest.parts.arm_r_brush.pivot[1]);
  armR.position.set(arx - bx, ary - by, -0.008);
  addPart(armR, "arm_r_brush", 0, 2);
  body.add(armR);

  const armL = new Group();
  const [alx, aly] = toWorld(manifest.parts.arm_l.pivot[0], manifest.parts.arm_l.pivot[1]);
  armL.position.set(alx - bx, aly - by, -0.008);
  addPart(armL, "arm_l", 0, 2);
  body.add(armL);

  // Torso + pleated skirt
  addPart(body, "torso_skirt", 0, 3, manifest.bodyPivot);

  // Red lantern-seal charm in front of pleated skirt
  const charm = new Group();
  const [cx, cy] = toWorld(manifest.parts.charm.pivot[0], manifest.parts.charm.pivot[1]);
  charm.position.set(cx - bx, cy - by, 0.010);
  addPart(charm, "charm", 0, 4);
  body.add(charm);

  // Head (neck pivot, child of body)
  const head = new Group();
  const [hx, hy] = toWorld(manifest.headPivot[0], manifest.headPivot[1]);
  head.position.set(hx - bx, hy - by, 0.020);
  head.userData.baseY = hy - by;
  body.add(head);

  // Sprouts behind mint crown
  const sproutL = new Group();
  const [slx, sly] = toWorld(manifest.parts.sprout_l.pivot[0], manifest.parts.sprout_l.pivot[1]);
  sproutL.position.set(slx - hx, sly - hy, -0.004);
  addPart(sproutL, "sprout_l", 0, 5);
  head.add(sproutL);

  const sproutR = new Group();
  const [srx, sry] = toWorld(manifest.parts.sprout_r.pivot[0], manifest.parts.sprout_r.pivot[1]);
  sproutR.position.set(srx - hx, sry - hy, -0.004);
  addPart(sproutR, "sprout_r", 0, 5);
  head.add(sproutR);

  // Head base (mint bob + clean warm peach face)
  addPart(head, "head_base", 0, 6, manifest.headPivot);

  // Animated face decals (eyes + mouth) layered cleanly under bangs_front
  const eyeGeom = makeFacePlane(manifest.eyeBox, manifest.headPivot, scale);
  const mouthGeom = makeFacePlane(manifest.mouthBox, manifest.headPivot, scale);
  disposables.push(eyeGeom, mouthGeom);

  const eyesMesh = new Mesh(eyeGeom, eyesMat);
  eyesMesh.name = "face_eyes";
  eyesMesh.position.z = 0.006;
  eyesMesh.renderOrder = 7;
  head.add(eyesMesh);

  const mouthMesh = new Mesh(mouthGeom, mouthMat);
  mouthMesh.name = "face_mouth";
  mouthMesh.position.z = 0.006;
  mouthMesh.renderOrder = 7;
  head.add(mouthMesh);

  // Mint bangs & cheek-framing hair strands layered cleanly ON TOP of eyes & blush
  addPart(head, "bangs_front", 0.012, 8, manifest.headPivot);

  const puppet: GeChanPuppet = {
    root,
    body,
    head,
    armR,
    armL,
    sproutL,
    sproutR,
    charm,
    legR,
    legL,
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
