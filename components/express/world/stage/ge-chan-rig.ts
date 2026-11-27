import {
  AnimationMixer,
  LoopRepeat,
  Mesh,
  Object3D,
  type AnimationAction,
  type Material,
  type MeshToonMaterial,
  type Texture,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import {
  faceAtTime,
  GE_CHAN_ATLAS_UV,
  type GeChanClip,
  type GeChanExpression,
  type GeChanEyes,
  type GeChanMouth,
} from "@/lib/express/world/ge-chan-pose";
import { outline } from "./kit";

/**
 * Ge-chan's live 3D rig: owns cloned materials and per-decal atlas textures
 * (so changing eyes never moves the mouth or touches the cached diorama model),
 * drives her AnimationMixer clips, and updates eye blinking and talk lip-flap
 * through the face atlas.
 */
export type GeChanRig = {
  root: Object3D;
  mixer: AnimationMixer;
  actions: Partial<Record<GeChanClip, AnimationAction>>;
  eyesMap: Texture | null;
  mouthMap: Texture | null;
  expression: GeChanExpression;
  activeClip: GeChanClip | null;
  lastEyes: GeChanEyes | null;
  lastMouth: GeChanMouth | null;
  /** Clock offset when the current clip started, so a clip switch plays from frame 0. */
  clipOrigin: number;
  lastTime: number | null;
};

const CLIPS: readonly GeChanClip[] = ["idle", "hop", "cheer", "wave", "worried", "talk"];

function applyCell(map: Texture | null, cell: keyof typeof GE_CHAN_ATLAS_UV) {
  if (!map) return;
  const rect = GE_CHAN_ATLAS_UV[cell];
  map.repeat.set(rect.w, rect.h);
  map.offset.set(rect.u, rect.v);
}

/**
 * Clones Ge-chan's skinned scene with owned materials, isolated eye/mouth atlas
 * textures, an ink outline, and prepared animation actions.
 */
export function rigGeChan(
  model: GLTF,
  initial: GeChanExpression,
  disposables: { dispose(): void }[],
  outlineWidth = 0.0085,
): GeChanRig {
  const root = cloneSkinned(model.scene);
  const owned = new Map<Material, MeshToonMaterial>();
  let eyesMap: Texture | null = null;
  let mouthMap: Texture | null = null;

  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const cloneMat = (source: Material) => {
      const existing = owned.get(source);
      if (existing) return existing;
      const own = source.clone() as MeshToonMaterial;
      owned.set(source, own);
      disposables.push(own);
      const isEyes = own.name === "face_eyes_mat" || mesh.name === "face_eyes";
      const isMouth = own.name === "face_mouth_mat" || mesh.name === "face_mouth";
      if ((isEyes || isMouth) && own.map) {
        // Clone the Texture wrapper so eyes and mouth keep independent UV offsets
        // while sharing the underlying GPU image bitmap.
        const tex = own.map.clone();
        tex.needsUpdate = true;
        own.map = tex;
        own.transparent = true;
        own.depthWrite = false;
        own.polygonOffset = true;
        own.polygonOffsetFactor = -1;
        disposables.push(tex);
        if (isEyes) eyesMap = tex;
        if (isMouth) mouthMap = tex;
      }
      return own;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(cloneMat) : cloneMat(mesh.material);
  });

  if (outlineWidth > 0) {
    disposables.push(outline(root, outlineWidth, "#1f2a44"));
  }

  const mixer = new AnimationMixer(root);
  const actions: Partial<Record<GeChanClip, AnimationAction>> = {};
  for (const name of CLIPS) {
    const clip = model.animations.find((candidate) => candidate.name === name);
    if (clip) {
      const action = mixer.clipAction(clip);
      action.setLoop(LoopRepeat, Infinity);
      actions[name] = action;
    }
  }

  const rig: GeChanRig = {
    root,
    mixer,
    actions,
    eyesMap,
    mouthMap,
    expression: initial,
    activeClip: null,
    lastEyes: null,
    lastMouth: null,
    clipOrigin: 0,
    lastTime: null,
  };
  setGeChanExpression(rig, initial, { instant: true, time: 0 });
  return rig;
}

/** Switches Ge-chan's target clip and face expression. */
export function setGeChanExpression(
  rig: GeChanRig,
  next: GeChanExpression,
  options: { instant?: boolean; time?: number } = {},
) {
  rig.expression = next;
  const targetClip = rig.actions[next.clip] ? next.clip : "idle";
  if (rig.activeClip !== targetClip) {
    const prev = rig.activeClip ? rig.actions[rig.activeClip] : undefined;
    const action = rig.actions[targetClip];
    if (action) {
      if (options.instant || !prev) {
        for (const candidate of Object.values(rig.actions)) {
          if (candidate && candidate !== action) candidate.stop();
        }
        action.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
      } else {
        action.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
        prev.crossFadeTo(action, 0.22, false);
      }
      rig.activeClip = targetClip;
      rig.clipOrigin = options.time ?? 0;
    }
  }
  const face = faceAtTime(next, options.time ?? 0, false);
  if (rig.lastEyes !== face.eyes) {
    applyCell(rig.eyesMap, face.eyes);
    rig.lastEyes = face.eyes;
  }
  if (rig.lastMouth !== face.mouth) {
    applyCell(rig.mouthMap, face.mouth);
    rig.lastMouth = face.mouth;
  }
}

/**
 * Advances or samples Ge-chan at `time` seconds.
 * - With `deterministic = true` (`?worldClock=T` or reduced motion): jumps
 *   directly to exact time `T` with no crossfade history.
 * - With `deterministic = false` (live animation): steps the mixer by `dt`
 *   so clip transitions crossfade smoothly.
 */
export function animateGeChan(rig: GeChanRig, time: number, options: { animated: boolean; deterministic: boolean }) {
  const { animated, deterministic } = options;
  if (deterministic || !animated) {
    const sampleTime = animated ? Math.max(0, time) : 0;
    const active = rig.activeClip ? rig.actions[rig.activeClip] : undefined;
    for (const candidate of Object.values(rig.actions)) {
      if (candidate && candidate !== active) candidate.stop();
    }
    if (active) {
      active.enabled = true;
      active.setEffectiveWeight(1);
      if (!active.isRunning()) active.play();
      const duration = active.getClip().duration || 1;
      active.time = sampleTime % duration;
    }
    rig.mixer.update(0);
    rig.lastTime = sampleTime;
  } else {
    const dt = rig.lastTime === null ? 0 : Math.max(0, Math.min(0.1, time - rig.lastTime));
    rig.lastTime = time;
    rig.mixer.update(dt);
  }

  const face = faceAtTime(rig.expression, time, animated);
  if (rig.lastEyes !== face.eyes) {
    applyCell(rig.eyesMap, face.eyes);
    rig.lastEyes = face.eyes;
  }
  if (rig.lastMouth !== face.mouth) {
    applyCell(rig.mouthMap, face.mouth);
    rig.lastMouth = face.mouth;
  }
}
