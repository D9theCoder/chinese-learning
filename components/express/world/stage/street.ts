import {
  AdditiveBlending,
  AlwaysDepth,
  BufferAttribute,
  BufferGeometry,
  Color,
  DepthTexture,
  DirectionalLight,
  DoubleSide,
  Euler,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  NoBlending,
  NormalBlending,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  UnsignedIntType,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Material,
  type Object3D,
  type WebGLRenderer,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { regionKits, type RegionKit } from "./biomes";
import { loadModel, NOISE, seeded, UV_VERTEX } from "./kit";
import { paintToon } from "./toon";

/**
 * A planet's living lesson street (owner, 2026-11-26 & 2026-11-27: "the actual
 * 3d moving/dynamic environment assets for the stage"). Levels, duels, the boss
 * and the arrival scene stand in a Lantern Haven dusk street built from its kit.
 *
 * Render-cost architecture (keeps SwiftShader e2e fast and clicks responsive):
 * 1. Static architecture (ground plane with noise pools, house frames, roofs,
 *    pavilion, stairs, bushes, rocks, post frames, tree trunks, and 8 PointLights)
 *    is baked ONCE per planet/size/context-restore into a 4x-MSAA color target
 *    plus a matching hardware DepthTexture.
 * 2. Live frames composite the baked street directly over the sky while writing
 *    its exact hardware depth (`gl_FragDepthEXT`), then draw ONLY the lean
 *    dynamic 3D layer with real depth occlusion (zero PointLights, zero MSAA):
 *    - Instanced swaying hanging lanterns on posts, overhead strings and eaves
 *    - Breeze-swaying overhead catenary ropes
 *    - Billowing cloth shop banners on timber brackets (cinnabar & dusk teal)
 *    - Wind-rippled weeping willow curtains and pine crowns (tucked behind roofs
 *      via the baked depth buffer)
 *    - Single-draw-call flickering lantern halos tracking each swaying lantern
 *    - Single-draw-call subtle warm candle flicker on street-facing windows
 *    - 3D drifting fireflies / lantern sparks along the edges (hidden at rest)
 *    - Soft evening mist drifting low down the far lane
 *
 * Every motion is a pure, deterministic function of the stage clock `time`, so
 * reduced motion (`time = 0`, `motion = false`) and `?worldClock=T` produce an
 * exact still picture.
 */

/** Where the sky shader puts its horizon (`hy` in the ground sky), up from the bottom. */
const HORIZON = 0.31;
/** Eye height and distance back from the street's first houses. */
const EYE = 1.6;
const CAMERA_Z = 9.5;
/** Half the dirt lane's width, and where the verge ends and the houses begin. */
const LANE = 1.1;
const FRONTAGE = 2.05;
const HAZE_NEAR = 11;
const HAZE_FAR = 46;
/** Local Y center of the glowing paper body inside `lantern_hanging` (origin at hook). */
const LANTERN_BODY_OFFSET_Y = -0.23;

/* ---- Pure deterministic motion helpers (unit-tested) ------------------------- */

export type LanternSwing = {
  /** Pitch sway along the lane (radians). */
  rx: number;
  /** Roll sway across the lane (radians). */
  rz: number;
  /** Optional rope attachment drift along Z (metres). */
  dz: number;
};

/**
 * Catenary breeze offset along Z at normalized span position `u` in [-1, 1]
 * (strictly 0 at the two posts `|u| >= 1`). Pure function of `(time, u, z)`.
 */
export function catenaryOffset(time: number, u: number, z: number, active: boolean): number {
  if (!active) return 0;
  const arch = Math.max(0, 1 - u * u);
  if (arch === 0) return 0;
  return Math.sin(time * 1.15 - z * 0.22 + u * 0.85) * 0.055 * arch;
}

/**
 * Pendulum sway of one hanging lantern at clock `time` (seconds).
 * Travelling breeze gusts ripple down `-Z` so lanterns swing in organic waves.
 * When `active` is false (reduced motion rest state), returns an exact calm hang.
 */
export function lanternSwing(
  time: number,
  seed: number,
  z: number,
  active: boolean,
  stringU: number | null = null,
): LanternSwing {
  if (!active) return { rx: 0, rz: 0, dz: 0 };
  const phase = seed * Math.PI * 2;
  const freq = 1.28 + (seed % 0.37);
  const gust = 0.5 + 0.5 * Math.sin(time * 0.78 - z * 0.14);
  const rz =
    Math.sin(time * freq + phase) * (0.075 + 0.085 * gust) +
    0.03 * Math.sin(time * 0.52 + phase * 0.6);
  const rx = Math.cos(time * (freq * 0.76) + phase * 1.3) * (0.035 + 0.032 * gust);
  const dz = stringU === null ? 0 : catenaryOffset(time, stringU, z, true);
  return { rx, rz, dz };
}

/* ---- Shaders ----------------------------------------------------------------- */

const GROUND_VERTEX = /* glsl */ `
varying vec3 vWorld;
varying float vDepth;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 view = viewMatrix * world;
  vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}
`;

/**
 * Grass verges, a paved lane with curb stones and fallen petals, warm pools
 * under the lanterns that glint on the stones, the far end lost in haze. The
 * ground is painted once into the baked street, so its detail costs no frames.
 */
const GROUND_FRAGMENT = /* glsl */ `
uniform vec3 uGrass;
uniform vec3 uShade;
uniform vec3 uMoss;
uniform vec3 uDirt;
uniform vec3 uLamp;
uniform vec3 uHaze;
uniform vec2 uHazeRange;
uniform float uLane;
uniform vec4 uPools[8];
varying vec3 vWorld;
varying float vDepth;
${NOISE}

/** Paving stones in uneven courses: x is 1 on a stone, y its own tone, z its lit upper edge. */
vec3 paving(vec2 p) {
  p += (vec2(noise2(p * 2.3), noise2(p * 2.3 + 9.0)) - 0.5) * 0.09;
  float row = floor(p.y * 3.2);
  float wide = 2.3 + hash12(vec2(row, 5.0)) * 0.8;
  float x = p.x * wide + hash12(vec2(row, 1.0)) * 7.0;
  vec2 id = vec2(floor(x), row);
  vec2 q = vec2(fract(x), fract(p.y * 3.2)) - 0.5;
  vec2 size = vec2(0.44, 0.40) - vec2(hash12(id + 2.0), hash12(id + 4.0)) * 0.06;
  vec2 d = abs(q) - size + 0.16;
  float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.16;
  float soft = max(fwidth(p.y * 3.2), 0.025);
  return vec3(1.0 - smoothstep(-soft, soft, dist), hash12(id), smoothstep(0.05, 0.38, q.y));
}

/** Short grass strokes in a jittered grid: +1 a lit blade, -1 a shaded one. */
float blades(vec2 p) {
  vec2 g = p * vec2(9.0, 6.0);
  vec2 cell = floor(g);
  float h = hash12(cell);
  vec2 q = fract(g) - 0.5 - (vec2(hash12(cell + 3.1), hash12(cell + 7.7)) - 0.5) * 0.5;
  q.x += q.y * (h - 0.5) * 0.9;
  float blade = (1.0 - smoothstep(0.04, 0.10, abs(q.x))) * (1.0 - smoothstep(0.22, 0.34, abs(q.y)));
  return blade * (h > 0.45 ? 1.0 : -1.0);
}

void main() {
  vec2 xz = vWorld.xz;
  // Fine detail fades before it is too small to draw without shimmer.
  float near = 1.0 - smoothstep(9.0, 22.0, vDepth);

  vec3 grass = mix(uShade, uGrass, smoothstep(0.3, 0.7, fbm2(xz * 0.45)));
  grass = mix(grass, uMoss, smoothstep(0.6, 0.78, fbm2(xz * 1.1 + 7.0)) * 0.7);
  grass *= 1.0 + blades(xz) * 0.22 * near;

  float edge = uLane + (noise2(vec2(xz.y * 0.8, 3.0)) - 0.5) * 0.4;
  float across = abs(xz.x);
  float lane = smoothstep(edge + 0.1, edge - 0.1, across);
  vec3 dirt = mix(uDirt * 0.72, uDirt, fbm2(xz * vec2(1.4, 0.45) + 3.0));
  dirt *= 0.9 + 0.2 * noise2(xz * 14.0) * near + 0.1 * (1.0 - near);

  // Flagstones down the middle, breaking up into earth towards the verges.
  vec3 stone = paving(xz);
  float laid = stone.x * smoothstep(edge - 0.02, edge - 0.45, across + (noise2(xz * 1.7) - 0.5) * 0.7);
  vec3 flag = uDirt * (0.84 + 0.42 * stone.y) * (0.94 + 0.12 * noise2(xz * 8.0));
  flag = mix(flag, vec3(dot(flag, vec3(0.333))), 0.35) * (1.0 + stone.z * 0.16);
  vec3 path = mix(dirt * mix(1.0, 0.72, near), mix(dirt, flag, 0.4 + 0.6 * near), laid);
  vec3 col = mix(grass, path, lane);

  // A line of curb stones where lane meets grass.
  vec2 curbAt = vec2((across - edge) * 7.0, xz.y * 4.2);
  vec2 curbCell = vec2(floor(curbAt.y), sign(xz.x));
  float curb = (1.0 - smoothstep(0.34, 0.46, abs(curbAt.x))) * (1.0 - smoothstep(0.36, 0.48, abs(fract(curbAt.y) - 0.5)));
  col = mix(col, uDirt * (0.9 + 0.5 * hash12(curbCell)), curb * 0.75 * near);

  // Petals and leaves blown into the gutters.
  vec2 fall = xz * 7.0;
  vec2 f = fract(fall) - 0.5 - (vec2(hash12(floor(fall) + 11.0), hash12(floor(fall) + 17.0)) - 0.5) * 0.6;
  float seed = hash12(floor(fall));
  float petal = step(0.9, seed) * (1.0 - smoothstep(0.10, 0.16, length(f * vec2(1.0, 1.9))));
  float gutter = smoothstep(0.6, 0.05, abs(across - edge + 0.25));
  col = mix(col, seed > 0.95 ? vec3(0.86, 0.30, 0.24) : vec3(0.92, 0.66, 0.30), petal * gutter * 0.85 * near);

  col *= 0.6;
  for (int i = 0; i < 8; i++) {
    vec4 pool = uPools[i];
    vec2 d = xz - pool.xy;
    col += uLamp * pool.w * exp(-dot(d, d) / (pool.z * pool.z)) * 0.5;
    // The stones are damp: a lantern's light streaks towards the viewer.
    vec2 streak = vec2(d.x * 3.2, d.y - pool.z * 0.9);
    col += uLamp * pool.w * exp(-dot(streak, streak) / (pool.z * pool.z * 1.6)) * laid * lane * stone.z * 0.55;
  }
  col = mix(col, uHaze, smoothstep(uHazeRange.x, uHazeRange.y, vDepth));
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Composites baked static street + writes its exact hardware depth for live 3D occlusion. */
const COMPOSITE_DIRECT_FRAGMENT = /* glsl */ `
uniform sampler2D uScene;
uniform sampler2D uDepth;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uScene, vUv);
  gl_FragColor = vec4(c.rgb / max(c.a, 1e-4), min(c.a, 1.0));
  #include <colorspace_fragment>
  gl_FragDepthEXT = texture2D(uDepth, vUv).r;
}
`;

/** Copies baked static street + depth into the linear fade target during screen changes. */
const COMPOSITE_TO_FADE_FRAGMENT = /* glsl */ `
uniform sampler2D uScene;
uniform sampler2D uDepth;
varying vec2 vUv;
void main() {
  gl_FragColor = texture2D(uScene, vUv);
  gl_FragDepthEXT = texture2D(uDepth, vUv).r;
}
`;

/** Lays the combined fade target over the sky in sRGB, faded in whole. */
const FADE_BLIT_FRAGMENT = /* glsl */ `
uniform sampler2D uScene;
uniform float uAlpha;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uScene, vUv);
  gl_FragColor = vec4(c.rgb / max(c.a, 1e-4), min(c.a, 1.0) * uAlpha);
  #include <colorspace_fragment>
}
`;

/** Batched camera-facing lantern halos: tracks swaying lantern centers + warm candle flicker. */
const HALO_BATCH_VERTEX = /* glsl */ `
attribute vec3 aCenter;
attribute vec2 aCorner;
attribute float aFade;
attribute float aPhase;
uniform float uTime;
uniform float uActive;
varying vec2 vCorner;
varying float vStrength;
void main() {
  vCorner = aCorner;
  float flick = 1.0 + uActive * (0.12 * sin(uTime * 2.9 + aPhase) + 0.06 * sin(uTime * 5.7 + aPhase * 2.1));
  float size = 0.5 * (0.96 + 0.04 * flick);
  vec4 viewCenter = modelViewMatrix * vec4(aCenter, 1.0);
  viewCenter.xy += aCorner * size;
  vStrength = 0.46 * aFade * flick;
  gl_Position = projectionMatrix * viewCenter;
}
`;

const HALO_BATCH_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
varying vec2 vCorner;
varying float vStrength;
void main() {
  float d = length(vCorner);
  float a = exp(-d * d * 4.8) * smoothstep(1.0, 0.72, d) * vStrength;
  gl_FragColor = vec4(uColor, a * 0.82);
  #include <colorspace_fragment>
}
`;

/** Batched window candle-glow overlays: soft organic warmth breathing on foreground panes. */
const WINDOW_GLOW_VERTEX = /* glsl */ `
attribute float aPhase;
varying vec2 vUv;
varying float vPhase;
varying float vDepth;
void main() {
  vUv = uv;
  vPhase = aPhase;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}
`;

const WINDOW_GLOW_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uActive;
uniform vec2 uHazeRange;
varying vec2 vUv;
varying float vPhase;
varying float vDepth;
void main() {
  float fade = 1.0 - smoothstep(uHazeRange.x, uHazeRange.y, vDepth);
  float breath = 0.5 + 0.5 * (0.65 * sin(uTime * 1.85 + vPhase) + 0.35 * sin(uTime * 4.1 + vPhase * 1.7));
  vec2 edge = smoothstep(0.0, 0.14, vUv) * smoothstep(1.0, 0.86, vUv);
  float mask = edge.x * edge.y;
  float strength = uActive * fade * mask * (0.04 + 0.16 * breath);
  gl_FragColor = vec4(uColor, strength);
  #include <colorspace_fragment>
}
`;

/** 3D drifting fireflies & lantern embers along the verges and willows (hidden at rest). */
const FIREFLY_VERTEX = /* glsl */ `
attribute vec3 aSeed;
uniform float uTime;
uniform float uDpr;
uniform float uLive;
uniform vec2 uHazeRange;
varying float vAlpha;
varying float vWarmth;
void main() {
  float phase = aSeed.x * 6.2831853;
  float speed = 0.45 + aSeed.y * 0.55;
  float rise = mod(position.y + uTime * (0.10 + aSeed.z * 0.12) + aSeed.x * 2.5, 3.2) + 0.32;
  vec3 pos = vec3(
    position.x + sin(uTime * speed + phase) * (0.22 + aSeed.y * 0.24),
    rise,
    position.z + cos(uTime * speed * 0.8 + phase * 1.4) * 0.38
  );
  vec4 view = modelViewMatrix * vec4(pos, 1.0);
  float depth = max(1.0, -view.z);
  float haze = 1.0 - smoothstep(uHazeRange.x, uHazeRange.y * 0.82, depth);
  float blink = pow(0.5 + 0.5 * sin(uTime * (1.35 + aSeed.z * 1.65) + phase * 2.0), 1.6);
  float heightFade = smoothstep(0.32, 0.72, rise) * smoothstep(3.52, 2.85, rise);
  vAlpha = uLive * haze * heightFade * (0.24 + 0.76 * blink);
  vWarmth = aSeed.z;
  gl_PointSize = clamp((52.0 + 34.0 * aSeed.y) * uDpr / depth, 3.0, 18.0);
  gl_Position = projectionMatrix * view;
}
`;

const FIREFLY_FRAGMENT = /* glsl */ `
uniform vec3 uLamp;
uniform vec3 uGlow;
varying float vAlpha;
varying float vWarmth;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 4.2) * smoothstep(1.0, 0.28, r2);
  vec3 col = mix(uLamp, uGlow, vWarmth) * (1.05 + 0.35 * core);
  float a = core * vAlpha * 0.78;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}
`;

/** Low evening mist wisps drifting gently across the far dirt lane. */
const MIST_VERTEX = /* glsl */ `
attribute vec3 aParams;
uniform float uTime;
uniform float uActive;
varying vec2 vUv;
varying float vAlpha;
void main() {
  vUv = uv;
  float span = 6.2;
  float drift = fract(aParams.x + uTime * aParams.y * uActive);
  float xShift = (drift - 0.5) * span;
  float edge = sin(drift * 3.14159265);
  vec3 pos = position + vec3(xShift, sin(uTime * 0.55 + aParams.z) * 0.04 * uActive, 0.0);
  vAlpha = edge * aParams.z * (0.55 + 0.45 * uActive);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const MIST_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
varying vec2 vUv;
varying float vAlpha;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float d = length(p * vec2(1.0, 1.35));
  float soft = exp(-d * d * 2.6) * smoothstep(1.0, 0.3, d);
  float a = soft * vAlpha;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}
`;

/* ---- Material wind injection helpers ----------------------------------------- */

function makeWillowWindMaterial(source: MeshToonMaterial, timeUniform: { value: number }, activeUniform: { value: number }) {
  const mat = source.clone();
  mat.customProgramCacheKey = () => "street-willow-wind";
  mat.onBeforeCompile = (shader) => {
    paintToon(shader);
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uActive = activeUniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uActive;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 wBase = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float wPhase = wBase.x * 0.65 + wBase.z * 0.35;
        float curtain = clamp((2.28 - position.y) / 1.50, 0.0, 1.0);
        float crown = clamp((position.y - 1.50) / 1.40, 0.0, 1.0);
        float sway = curtain * curtain * 0.20 + crown * 0.055;
        float breeze = sin(uTime * 1.35 + wPhase + position.y * 1.15)
                     + 0.35 * sin(uTime * 2.75 + wPhase * 1.7 + position.x * 2.1);
        transformed.x += breeze * sway * uActive;
        transformed.z += cos(uTime * 1.05 + wPhase * 1.3 + position.z * 1.8) * sway * 0.65 * uActive;`,
      );
  };
  return mat;
}

function makePineWindMaterial(source: MeshToonMaterial, timeUniform: { value: number }, activeUniform: { value: number }) {
  const mat = source.clone();
  mat.customProgramCacheKey = () => "street-pine-wind";
  mat.onBeforeCompile = (shader) => {
    paintToon(shader);
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uActive = activeUniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uActive;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 pBase = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float pPhase = pBase.x * 0.55 + pBase.z * 0.28;
        float lift = pow(clamp((position.y - 1.05) / 1.65, 0.0, 1.0), 1.35);
        float wave = sin(uTime * 1.1 + pPhase) + 0.3 * sin(uTime * 2.3 + pPhase * 1.9);
        transformed.x += wave * 0.065 * lift * uActive;
        transformed.z += cos(uTime * 0.85 + pPhase * 1.2) * 0.032 * lift * uActive;`,
      );
  };
  return mat;
}

function makeRopeWindMaterial(source: MeshToonMaterial, timeUniform: { value: number }, activeUniform: { value: number }) {
  const mat = source.clone();
  mat.customProgramCacheKey = () => "street-rope-wind";
  mat.onBeforeCompile = (shader) => {
    paintToon(shader);
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uActive = activeUniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uActive;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 rBase = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float u = clamp(position.x / 1.5, -1.0, 1.0);
        float arch = max(0.0, 1.0 - u * u);
        float dz = sin(uTime * 1.15 - rBase.z * 0.22 + u * 0.85) * 0.055 * arch * uActive;
        transformed.z += dz;
        transformed.y -= abs(dz) * 0.14;`,
      );
  };
  return mat;
}

function makeBannerWindMaterial(
  source: MeshToonMaterial,
  timeUniform: { value: number },
  activeUniform: { value: number },
  tintHex?: string,
) {
  const mat = source.clone();
  if (tintHex) mat.color = new Color(tintHex);
  mat.side = DoubleSide;
  mat.customProgramCacheKey = () => "street-banner-wind";
  mat.onBeforeCompile = (shader) => {
    paintToon(shader);
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uActive = activeUniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uActive;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 bBase = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float bPhase = bBase.z * 0.45 + bBase.x * 0.9;
        // Pin the timber rod, mount plate, brace and top header (y >= -0.06).
        float drop = clamp((-position.y - 0.06) / 1.05, 0.0, 1.0);
        float bend = pow(drop, 1.35);
        float gust = 0.65 + 0.35 * sin(uTime * 0.82 - bBase.z * 0.16);
        float wave = sin(uTime * 2.55 - drop * 4.2 + bPhase);
        float flutter = 0.45 * sin(uTime * 4.4 - drop * 6.5 + bPhase * 1.6);
        transformed.z += (0.16 * bend * gust + 0.075 * (wave + flutter * 0.45) * drop) * uActive;
        transformed.x += 0.032 * cos(uTime * 2.1 - drop * 3.4 + bPhase) * drop * uActive;`,
      );
  };
  return mat;
}

/* ---- Scene types & helpers --------------------------------------------------- */

type SwingingLantern = {
  pivot: Vector3;
  yaw: number;
  scale: number;
  seed: number;
  stringU: number | null;
  haloIndex: number;
};

type LanternBatch = {
  meshes: InstancedMesh[];
  items: SwingingLantern[];
  haloCenters: BufferAttribute | null;
  haloQuadCount: number;
};

type Built = {
  planetId: string;
  staticScene: Scene;
  dynamicScene: Scene;
  camera: PerspectiveCamera;
  owned: { dispose(): void }[];
  lanterns: LanternBatch;
  timeUniform: { value: number };
  activeUniform: { value: number };
  liveUniform: { value: number };
  dprUniform: { value: number };
};

export type StreetLayer = {
  /** The planet whose street should show, or null to fade it away. */
  show(planetId: string | null): void;
  /** Advances the fade; true while it moves. */
  step(dt: number): boolean;
  /** Draws the living street at stage clock `time` (seconds). */
  draw(time: number): void;
  /** Ends the fade at once (frozen clock, motion off). */
  settle(): void;
  setMotion(allowed: boolean): void;
  resize(width: number, height: number, dpr: number): void;
  /** Re-bakes the static street and depth after the WebGL context comes back. */
  restore(): void;
  /** True while the street is showing, fading or being built. */
  active(): boolean;
  dispose(): void;
};

/** The vertical field of view: wide screens see the whole street, tall ones a little more sky and lane. */
const fovFor = (aspect: number) => (aspect >= 1 ? 40 : 40 + (1 - aspect) * 20);

/** Turns the camera up just enough that the horizon lands on the sky's horizon line. */
function aim(camera: PerspectiveCamera) {
  const half = (camera.fov * Math.PI) / 360;
  camera.position.set(0, EYE, CAMERA_Z);
  camera.rotation.set(Math.atan((1 - 2 * HORIZON) * Math.tan(half)), 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** Extracts mesh primitives `(geometry, material)` from a glTF kit piece (single Mesh or Group). */
function collectPrimitives(root: Object3D): { geometry: BufferGeometry; material: Material }[] {
  const out: { geometry: BufferGeometry; material: Material }[] = [];
  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (mat) out.push({ geometry: mesh.geometry as BufferGeometry, material: mat });
  });
  return out;
}

/** Transforms a local point by a house's `(x, 0, z)` position and Y-rotation `turn`. */
function localToWorld(lx: number, ly: number, lz: number, hx: number, hz: number, turn: number) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return new Vector3(hx + lx * c + lz * s, ly, hz - lx * s + lz * c);
}

/** Builds a single batched Geometry for all camera-facing lantern halos. */
function buildHaloBatch(
  centers: Vector3[],
  phases: number[],
  cameraPos: Vector3,
  lampColor: string,
  timeUniform: { value: number },
  activeUniform: { value: number },
  owned: { dispose(): void }[],
) {
  const n = centers.length;
  const positions = new Float32Array(n * 4 * 3);
  const aCenter = new Float32Array(n * 4 * 3);
  const aCorner = new Float32Array(n * 4 * 2);
  const aFade = new Float32Array(n * 4);
  const aPhase = new Float32Array(n * 4);
  const indices: number[] = [];
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];

  for (let i = 0; i < n; i++) {
    const at = centers[i];
    const depth = cameraPos.z - at.z;
    const fade = depth < 3 ? 0 : 1 - Math.min(1, Math.max(0, (depth - HAZE_NEAR) / (HAZE_FAR - HAZE_NEAR)));
    const phase = phases[i];
    const baseV = i * 4;
    for (let k = 0; k < 4; k++) {
      const v = baseV + k;
      aCenter[v * 3] = at.x;
      aCenter[v * 3 + 1] = at.y;
      aCenter[v * 3 + 2] = at.z;
      aCorner[v * 2] = corners[k][0];
      aCorner[v * 2 + 1] = corners[k][1];
      aFade[v] = fade;
      aPhase[v] = phase;
    }
    indices.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  const centerAttr = new BufferAttribute(aCenter, 3);
  geometry.setAttribute("aCenter", centerAttr);
  geometry.setAttribute("aCorner", new BufferAttribute(aCorner, 2));
  geometry.setAttribute("aFade", new BufferAttribute(aFade, 1));
  geometry.setAttribute("aPhase", new BufferAttribute(aPhase, 1));
  geometry.setIndex(indices);

  const material = new ShaderMaterial({
    vertexShader: HALO_BATCH_VERTEX,
    fragmentShader: HALO_BATCH_FRAGMENT,
    uniforms: {
      uColor: { value: new Color(lampColor) },
      uTime: timeUniform,
      uActive: activeUniform,
    },
    transparent: true,
    blending: AdditiveBlending,
    depthTest: true,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  owned.push(geometry, material);
  return { mesh, centerAttr };
}

/** Builds one batched Mesh of subtle warm-flickering overlays on foreground house windows. */
function buildWindowFlickerBatch(
  windows: { center: Vector3; width: number; height: number; turn: number; phase: number }[],
  lampColor: string,
  timeUniform: { value: number },
  activeUniform: { value: number },
  owned: { dispose(): void }[],
) {
  const n = windows.length;
  const positions = new Float32Array(n * 4 * 3);
  const uvs = new Float32Array(n * 4 * 2);
  const phases = new Float32Array(n * 4);
  const indices: number[] = [];
  const corners = [
    [-0.5, -0.5, 0, 0],
    [0.5, -0.5, 1, 0],
    [0.5, 0.5, 1, 1],
    [-0.5, 0.5, 0, 1],
  ];

  for (let i = 0; i < n; i++) {
    const win = windows[i];
    const c = Math.cos(win.turn);
    const s = Math.sin(win.turn);
    const baseV = i * 4;
    for (let k = 0; k < 4; k++) {
      const [cx, cy, u, v] = corners[k];
      const lx = cx * win.width;
      const ly = cy * win.height;
      const idx = baseV + k;
      positions[idx * 3] = win.center.x + lx * c;
      positions[idx * 3 + 1] = win.center.y + ly;
      positions[idx * 3 + 2] = win.center.z - lx * s;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
      phases[idx] = win.phase;
    }
    indices.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setAttribute("aPhase", new BufferAttribute(phases, 1));
  geometry.setIndex(indices);

  const material = new ShaderMaterial({
    vertexShader: WINDOW_GLOW_VERTEX,
    fragmentShader: WINDOW_GLOW_FRAGMENT,
    uniforms: {
      uColor: { value: new Color(lampColor) },
      uTime: timeUniform,
      uActive: activeUniform,
      uHazeRange: { value: [HAZE_NEAR, HAZE_FAR] },
    },
    transparent: true,
    blending: AdditiveBlending,
    side: DoubleSide,
    depthTest: true,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = 2;
  owned.push(geometry, material);
  return mesh;
}

/** Builds 3D drifting fireflies / lantern sparks framing the verges and willow curtains. */
function buildFireflies(
  random: () => number,
  lampColor: string,
  timeUniform: { value: number },
  liveUniform: { value: number },
  dprUniform: { value: number },
  owned: { dispose(): void }[],
) {
  const count = 38;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    // Frame the left & right verges, willow curtains and upper eaves, leaving the center lane calm.
    const x = side * (1.05 + random() * 1.9);
    const y = 0.35 + random() * 3.1;
    const z = 5.2 - random() * 27.0;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    seeds[i * 3] = random();
    seeds[i * 3 + 1] = random();
    seeds[i * 3 + 2] = random();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new BufferAttribute(seeds, 3));

  const material = new ShaderMaterial({
    vertexShader: FIREFLY_VERTEX,
    fragmentShader: FIREFLY_FRAGMENT,
    uniforms: {
      uLamp: { value: new Color(lampColor) },
      uGlow: { value: new Color("#fff2b8") },
      uTime: timeUniform,
      uLive: liveUniform,
      uDpr: dprUniform,
      uHazeRange: { value: [HAZE_NEAR, HAZE_FAR] },
    },
    transparent: true,
    blending: AdditiveBlending,
    depthTest: true,
    depthWrite: false,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  owned.push(geometry, material);
  return points;
}

/** Builds soft translucent evening mist ribbons drifting low across the far lane. */
function buildLaneMist(
  random: () => number,
  hazeColor: string,
  timeUniform: { value: number },
  activeUniform: { value: number },
  owned: { dispose(): void }[],
) {
  const specs = [
    { z: -4.5, y: 0.28, w: 3.4, h: 0.72, speed: 0.032, alpha: 0.075 },
    { z: -8.5, y: 0.36, w: 4.0, h: 0.85, speed: -0.026, alpha: 0.09 },
    { z: -12.5, y: 0.42, w: 4.5, h: 0.95, speed: 0.022, alpha: 0.10 },
    { z: -17.0, y: 0.48, w: 5.0, h: 1.05, speed: -0.020, alpha: 0.11 },
    { z: -21.5, y: 0.55, w: 5.4, h: 1.15, speed: 0.018, alpha: 0.115 },
    { z: -26.0, y: 0.62, w: 6.0, h: 1.25, speed: -0.016, alpha: 0.12 },
  ];
  const n = specs.length;
  const positions = new Float32Array(n * 4 * 3);
  const uvs = new Float32Array(n * 4 * 2);
  const params = new Float32Array(n * 4 * 3);
  const indices: number[] = [];
  const corners = [
    [-0.5, -0.5, 0, 0],
    [0.5, -0.5, 1, 0],
    [0.5, 0.5, 1, 1],
    [-0.5, 0.5, 0, 1],
  ];

  for (let i = 0; i < n; i++) {
    const sp = specs[i];
    const startPhase = random();
    const baseV = i * 4;
    for (let k = 0; k < 4; k++) {
      const [cx, cy, u, v] = corners[k];
      const idx = baseV + k;
      positions[idx * 3] = cx * sp.w;
      positions[idx * 3 + 1] = sp.y + cy * sp.h;
      positions[idx * 3 + 2] = sp.z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
      params[idx * 3] = startPhase;
      params[idx * 3 + 1] = sp.speed;
      params[idx * 3 + 2] = sp.alpha;
    }
    indices.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setAttribute("aParams", new BufferAttribute(params, 3));
  geometry.setIndex(indices);

  // Warm indigo-lavender river mist blending into the far dusk haze.
  const mistColor = new Color(hazeColor).lerp(new Color("#7b8cb5"), 0.35);
  const material = new ShaderMaterial({
    vertexShader: MIST_VERTEX,
    fragmentShader: MIST_FRAGMENT,
    uniforms: {
      uColor: { value: mistColor },
      uTime: timeUniform,
      uActive: activeUniform,
    },
    transparent: true,
    blending: NormalBlending,
    depthTest: true,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  owned.push(geometry, material);
  return mesh;
}

/* ---- The StreetLayer --------------------------------------------------------- */

export function createStreet(renderer: WebGLRenderer, onChange: () => void): StreetLayer {
  const staticTarget = new WebGLRenderTarget(2, 2, { samples: 4, colorSpace: SRGBColorSpace });
  const depthTexture = new DepthTexture(2, 2, UnsignedIntType);
  depthTexture.minFilter = NearestFilter;
  depthTexture.magFilter = NearestFilter;
  const staticDepthTarget = new WebGLRenderTarget(2, 2, { samples: 0, depthTexture });
  const fadeTarget = new WebGLRenderTarget(2, 2, { samples: 0 });
  const depthOnlyMaterial = new MeshBasicMaterial({ colorWrite: false, depthWrite: true });

  const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new PlaneGeometry(2, 2);

  const compositeDirect = new ShaderMaterial({
    vertexShader: UV_VERTEX,
    fragmentShader: COMPOSITE_DIRECT_FRAGMENT,
    uniforms: { uScene: { value: staticTarget.texture }, uDepth: { value: depthTexture } },
    transparent: true,
    blending: NormalBlending,
    depthTest: true,
    depthFunc: AlwaysDepth,
    depthWrite: true,
  });
  const compositeDirectScene = new Scene();
  compositeDirectScene.add(new Mesh(quad, compositeDirect));

  const compositeToFade = new ShaderMaterial({
    vertexShader: UV_VERTEX,
    fragmentShader: COMPOSITE_TO_FADE_FRAGMENT,
    uniforms: { uScene: { value: staticTarget.texture }, uDepth: { value: depthTexture } },
    transparent: false,
    blending: NoBlending,
    depthTest: true,
    depthFunc: AlwaysDepth,
    depthWrite: true,
  });
  const compositeToFadeScene = new Scene();
  compositeToFadeScene.add(new Mesh(quad, compositeToFade));

  const fadeBlitUniforms = { uScene: { value: fadeTarget.texture }, uAlpha: { value: 0 } };
  const fadeBlit = new ShaderMaterial({
    vertexShader: UV_VERTEX,
    fragmentShader: FADE_BLIT_FRAGMENT,
    uniforms: fadeBlitUniforms,
    transparent: true,
    blending: NormalBlending,
    depthTest: false,
    depthWrite: false,
  });
  const fadeBlitScene = new Scene();
  fadeBlitScene.add(new Mesh(quad, fadeBlit));

  // Reusable scratch objects so live updates allocate zero heap objects per frame.
  const scratchMat = new Matrix4();
  const scratchPos = new Vector3();
  const scratchQuat = new Quaternion();
  const scratchEuler = new Euler(0, 0, 0, "YXZ");
  const scratchScale = new Vector3();
  const scratchHalo = new Vector3();
  const scratchClear = new Color();

  let width = 1;
  let height = 1;
  let dpr = 1;
  let motion = true;
  let alpha = 0;
  let wanted: string | null = null;
  let built: Built | null = null;
  let building: string | null = null;
  /** Planets whose kit failed to load this session. */
  const failed = new Set<string>();
  let dirty = true;
  let disposed = false;

  const teardown = (old: Built) => {
    for (const item of old.owned) item.dispose();
  };

  const layOut = (kit: RegionKit, kitModel: GLTF, camera: PerspectiveCamera): Omit<Built, "planetId" | "camera"> => {
    const staticScene = new Scene();
    const dynamicScene = new Scene();
    const owned: { dispose(): void }[] = [];
    const look = kit.street;
    const timeUniform = { value: 0 };
    const activeUniform = { value: 1 };
    const liveUniform = { value: 1 };
    const dprUniform = { value: dpr };

    // Shared dusk fog + base lighting on both static and dynamic scenes.
    const hazeColor = new Color(look.haze);
    staticScene.fog = new Fog(hazeColor, HAZE_NEAR, HAZE_FAR);
    dynamicScene.fog = new Fog(hazeColor, HAZE_NEAR, HAZE_FAR);

    staticScene.add(new HemisphereLight(new Color(look.sky), new Color(look.ground), 1.05));
    const sunStatic = new DirectionalLight(new Color(look.sun), 1.7);
    sunStatic.position.set(5, 7, -30);
    staticScene.add(sunStatic);
    staticScene.add(sunStatic.target);

    // Dynamic scene uses Hemisphere + Sun only (zero PointLights for SwiftShader speed).
    dynamicScene.add(new HemisphereLight(new Color(look.sky), new Color(look.ground), 1.12));
    const sunDyn = new DirectionalLight(new Color(look.sun), 1.65);
    sunDyn.position.set(5, 7, -30);
    dynamicScene.add(sunDyn);
    dynamicScene.add(sunDyn.target);

    const random = seeded(`street:${kit.kit}`);
    const staticTown = new Group();
    staticScene.add(staticTown);
    const dynamicTown = new Group();
    dynamicScene.add(dynamicTown);

    const placeStatic = (name: string, x: number, z: number, turn: number, scale = 1) => {
      const source = kitModel.scene.getObjectByName(name);
      if (!source) return null;
      const object = source.clone();
      object.position.set(x, 0, z);
      object.rotation.set(0, turn, 0);
      object.scale.setScalar(scale);
      staticTown.add(object);
      return object;
    };

    // Cached wind-animated materials shared across all animated foliage, ropes and banners.
    const willowMats = new Map<Material, MeshToonMaterial>();
    const pineMats = new Map<Material, MeshToonMaterial>();
    const ropeMats = new Map<Material, MeshToonMaterial>();
    const bannerCinnabarMats = new Map<Material, MeshToonMaterial>();
    const bannerTealMats = new Map<Material, MeshToonMaterial>();

    const applyWind = (
      object: Object3D,
      cache: Map<Material, MeshToonMaterial>,
      factory: (src: MeshToonMaterial) => MeshToonMaterial,
    ) => {
      object.traverse((child) => {
        const mesh = child as Mesh;
        if (!mesh.isMesh) return;
        const src = mesh.material as MeshToonMaterial;
        let mat = cache.get(src);
        if (!mat) {
          mat = factory(src);
          cache.set(src, mat);
          owned.push(mat);
        }
        mesh.material = mat;
      });
    };

    const placeAnimatedTree = (kind: "willow" | "pine", x: number, z: number, turn: number, scale: number) => {
      // Animate foreground & midground trees (z > -16); far-haze trees bake statically.
      const animate = z > -16;
      if (!animate) {
        placeStatic(kind, x, z, turn, scale);
        return;
      }
      const trunkName = kind === "willow" ? "willow_trunk" : "pine_trunk";
      const canopyName = kind === "willow" ? "willow_canopy" : "pine_canopy";
      const canopySrc = kitModel.scene.getObjectByName(canopyName);
      if (!canopySrc || !kitModel.scene.getObjectByName(trunkName)) {
        placeStatic(kind, x, z, turn, scale);
        return;
      }
      placeStatic(trunkName, x, z, turn, scale);
      const canopy = canopySrc.clone();
      canopy.position.set(x, 0, z);
      canopy.rotation.set(0, turn, 0);
      canopy.scale.setScalar(scale);
      if (kind === "willow") {
        applyWind(canopy, willowMats, (src) => makeWillowWindMaterial(src, timeUniform, activeUniform));
      } else {
        applyWind(canopy, pineMats, (src) => makePineWindMaterial(src, timeUniform, activeUniform));
      }
      dynamicTown.add(canopy);
    };

    const swingingLanterns: SwingingLantern[] = [];
    const haloCenters: Vector3[] = [];
    const haloPhases: number[] = [];
    const lanternLampPoints: Vector3[] = [];
    const windowGlows: { center: Vector3; width: number; height: number; turn: number; phase: number }[] = [];
    const bannerSource = kitModel.scene.getObjectByName("street_banner");
    let bannerCount = 0;

    const addSwingingLantern = (pivot: Vector3, yaw: number, scale: number, stringU: number | null = null) => {
      const seed = random();
      const bodyAt = new Vector3(pivot.x, pivot.y + LANTERN_BODY_OFFSET_Y * scale, pivot.z);
      const haloIndex = haloCenters.length;
      haloCenters.push(bodyAt.clone());
      haloPhases.push(seed * Math.PI * 2);
      lanternLampPoints.push(bodyAt);
      swingingLanterns.push({ pivot, yaw, scale, seed, stringU, haloIndex });
    };

    // Houses down both sides, fronts to the lane, with swaying eaves lanterns,
    // flickering window glow, leaning willows and billowing shop banners.
    for (const side of [-1, 1] as const) {
      let z = side < 0 ? 7 : 5.6;
      let houseIndex = 0;
      while (z > -31) {
        const roll = random();
        if (roll < 0.16) {
          placeAnimatedTree("willow", side * (FRONTAGE + 0.9), z - 1.2, random() * Math.PI * 2, 1.05);
          z -= 2.6;
          continue;
        }
        const isA = roll < 0.58;
        const depth = isA ? 2.2 : 2.44;
        const length = isA ? 2.89 : 2.36;
        const back = random() < 0.25 ? 0.35 : random() * 0.12;
        const hx = side * (FRONTAGE + depth / 2 + back);
        const hz = z - length / 2;
        const turn = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        const nearForeground = hz > -16;

        // Foreground houses use the frameless variant so their eaves lanterns sway live.
        const frameName = isA ? "house_a_frame" : "house_b_frame";
        const useFrame = nearForeground && Boolean(kitModel.scene.getObjectByName(frameName));
        placeStatic(useFrame ? frameName : isA ? "house_a" : "house_b", hx, hz, turn);

        if (useFrame) {
          if (isA) {
            addSwingingLantern(localToWorld(-0.88, 1.44, 0.92, hx, hz, turn), turn, 0.85);
          } else {
            addSwingingLantern(localToWorld(-0.78, 1.33, 1.16, hx, hz, turn), turn, 0.82);
            addSwingingLantern(localToWorld(0.78, 1.33, 1.16, hx, hz, turn), turn, 0.82);
          }
        }

        // Subtle warm candle flicker overlay on foreground/midground street-facing windows.
        if (hz > -18) {
          if (isA) {
            windowGlows.push({
              center: localToWorld(0.46, 0.96, 0.84, hx, hz, turn),
              width: 0.52,
              height: 0.44,
              turn,
              phase: random() * Math.PI * 2,
            });
          } else {
            windowGlows.push(
              {
                center: localToWorld(0.0, 0.88, 0.99, hx, hz, turn),
                width: 1.14,
                height: 0.5,
                turn,
                phase: random() * Math.PI * 2,
              },
              {
                center: localToWorld(0.0, 1.82, 0.88, hx, hz, turn),
                width: 0.64,
                height: 0.34,
                turn,
                phase: random() * Math.PI * 2,
              },
            );
          }
        }

        // Mount billowing shop banners on alternating foreground/midground storefronts,
        // framing both sides of the street clear of the center Hanzi lesson column.
        if (bannerSource && hz < 5.5 && hz > -15 && (houseIndex === 0 || houseIndex % 2 === (side < 0 ? 1 : 0))) {
          const banner = bannerSource.clone();
          const wallX = side * (FRONTAGE + back - 0.04);
          const mountY = isA ? 2.02 : 2.34;
          banner.position.set(wallX, mountY, hz + (isA ? 0.55 : -0.45));
          banner.rotation.set(0, side < 0 ? 0 : Math.PI, 0);
          banner.scale.setScalar(0.92);
          const teal = bannerCount % 2 === 1;
          bannerCount++;
          banner.traverse((child) => {
            const mesh = child as Mesh;
            if (!mesh.isMesh) return;
            const src = mesh.material as MeshToonMaterial;
            if (src.name === "banner_cinnabar") {
              const cache = teal ? bannerTealMats : bannerCinnabarMats;
              let mat = cache.get(src);
              if (!mat) {
                mat = makeBannerWindMaterial(src, timeUniform, activeUniform, teal ? "#255764" : undefined);
                cache.set(src, mat);
                owned.push(mat);
              }
              mesh.material = mat;
            } else if (src.name === "kit_gold") {
              // Tassels at the bottom corners ride the same wind wave as the cloth hem.
              const cache = bannerCinnabarMats;
              let mat = cache.get(src);
              if (!mat) {
                mat = makeBannerWindMaterial(src, timeUniform, activeUniform);
                cache.set(src, mat);
                owned.push(mat);
              }
              mesh.material = mat;
            }
          });
          dynamicTown.add(banner);
        }

        houseIndex++;
        z -= length + 0.25 + random() * 0.5;
      }

      // Trees behind the roofs, so the skyline is never a flat row.
      for (let tz = 8; tz > -36; tz -= 3 + random() * 2.5) {
        const kind = random() < 0.55 ? "willow" : "pine";
        placeAnimatedTree(kind, side * (5.4 + random() * 2.2), tz, random() * Math.PI * 2, 1.1 + random() * 0.35);
      }
    }

    // Lantern posts along the verges: static post frames + live swaying lanterns.
    const pools: number[][] = [];
    const hasPostFrame = Boolean(kitModel.scene.getObjectByName("lantern_post_frame"));
    [1.4, -3.2, -7.8, -12.4, -17, -21.6].forEach((z, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      const px = side * (LANE + 0.5);
      const turn = side < 0 ? 0 : Math.PI;
      placeStatic(hasPostFrame ? "lantern_post_frame" : "lantern_post", px, z, turn);
      if (hasPostFrame) {
        addSwingingLantern(new Vector3(px + (side < 0 ? 0.4 : -0.4), 1.805, z), turn, 1.05);
      }
      if (pools.length < 8) pools.push([side * (LANE + 0.05), z, 1.5, 1]);
    });

    // Overhead lantern strings: static posts + swaying catenary rope + 5 swaying lanterns each.
    const hasStringSplit =
      Boolean(kitModel.scene.getObjectByName("lantern_string_posts")) &&
      Boolean(kitModel.scene.getObjectByName("lantern_string_rope"));
    const spanScaleX = ((FRONTAGE - 0.1) * 2) / 3.24;
    for (const [z, lift] of [[2.6, 1.55], [-6.2, 1.45], [-14, 1.35]]) {
      if (hasStringSplit) {
        const posts = placeStatic("lantern_string_posts", 0, z, 0);
        if (posts) posts.scale.set(spanScaleX, lift, 1);
        const ropeSrc = kitModel.scene.getObjectByName("lantern_string_rope")!;
        const rope = ropeSrc.clone();
        rope.position.set(0, 0, z);
        rope.scale.set(spanScaleX, lift, 1);
        applyWind(rope, ropeMats, (src) => makeRopeWindMaterial(src, timeUniform, activeUniform));
        dynamicTown.add(rope);
        for (let i = 0; i < 5; i++) {
          const lx = -1.0 + 2.0 * (i / 4.0);
          const u = lx / 1.5;
          const attachY = (1.82 + 0.36 * u * u) * lift;
          addSwingingLantern(new Vector3(lx * spanScaleX, attachY, z), 0, 0.94, u);
        }
      } else {
        const string = placeStatic("lantern_string", 0, z, 0);
        if (string) string.scale.set(spanScaleX, lift, 1);
      }
    }

    // Bushes and rocks tucked along the verges.
    for (let z = 8; z > -26; z -= 1.4 + random() * 1.8) {
      const side = random() < 0.5 ? -1 : 1;
      const name = random() < 0.6 ? "bush" : random() < 0.5 ? "rock_a" : "rock_b";
      placeStatic(name, side * (LANE + 0.45 + random() * 0.35), z, random() * Math.PI * 2, 0.55 + random() * 0.3);
    }

    // The far end: steps up to a pavilion between two pines.
    placeStatic("stairs", 0, -31.2, 0, 1.25);
    placeStatic("pavilion", 0, -34, 0, 1.55);
    placeStatic("pine", -3.6, -33, 0.4, 1.35);
    placeStatic("pine", 3.8, -32.4, 2.1, 1.45);

    // Lantern paper glows orange: darker under the lamps so lit faces never clip to white.
    let paperMat: MeshToonMaterial | null = null;
    const tuneLanternPaper = (root: Object3D) => {
      root.traverse((object) => {
        const mesh = object as Mesh;
        if (!mesh.isMesh || (mesh.material as Material).name !== "lantern_paper") return;
        if (!paperMat) {
          const glow = (mesh.material as MeshToonMaterial).clone();
          glow.color.multiplyScalar(0.3);
          glow.emissiveIntensity = 1;
          paperMat = glow;
          owned.push(glow);
        }
        mesh.material = paperMat;
      });
    };
    tuneLanternPaper(staticTown);

    // Build InstancedMeshes for all swaying `lantern_hanging` instances (4 draw calls total).
    const lanternMeshes: InstancedMesh[] = [];
    const hangingSrc = kitModel.scene.getObjectByName("lantern_hanging");
    if (hangingSrc && swingingLanterns.length > 0) {
      const primitives = collectPrimitives(hangingSrc);
      for (const { geometry, material } of primitives) {
        let mat = material;
        if (material.name === "lantern_paper") {
          if (!paperMat) {
            const glow = (material as MeshToonMaterial).clone();
            glow.color.multiplyScalar(0.3);
            glow.emissiveIntensity = 1;
            paperMat = glow;
            owned.push(glow);
          }
          mat = paperMat;
        }
        const inst = new InstancedMesh(geometry, mat, swingingLanterns.length);
        inst.frustumCulled = false;
        dynamicTown.add(inst);
        lanternMeshes.push(inst);
        owned.push(inst);
      }
    }

    // Warm PointLights baked into the static scene (houses, verges, posts).
    const lamps = lanternLampPoints
      .filter((at) => at.z > -12)
      .sort((a, b) => b.z - a.z)
      .slice(0, 8);
    for (const at of lamps) {
      const lamp = new PointLight(new Color(look.lamp), 2.4, 5.5, 2);
      lamp.position.set(at.x, at.y - 0.5, at.z);
      staticScene.add(lamp);
    }

    // Single batched draw call for all swaying/flickering lantern halos.
    let haloCenterAttr: BufferAttribute | null = null;
    if (haloCenters.length > 0) {
      const { mesh, centerAttr } = buildHaloBatch(
        haloCenters,
        haloPhases,
        camera.position,
        look.lamp,
        timeUniform,
        activeUniform,
        owned,
      );
      dynamicScene.add(mesh);
      haloCenterAttr = centerAttr;
    }

    // Single batched draw call for subtle warm window candle flicker.
    if (windowGlows.length > 0) {
      dynamicScene.add(buildWindowFlickerBatch(windowGlows, look.lamp, timeUniform, activeUniform, owned));
    }

    // 3D drifting fireflies / lantern sparks along the edges + low evening lane mist.
    dynamicScene.add(buildFireflies(random, look.lamp, timeUniform, liveUniform, dprUniform, owned));
    dynamicScene.add(buildLaneMist(random, look.haze, timeUniform, activeUniform, owned));

    // The ground: wide and deep enough to run past every edge into the haze (baked statically).
    const groundGeometry = new PlaneGeometry(90, 110);
    groundGeometry.rotateX(-Math.PI / 2);
    groundGeometry.translate(0, 0, -40);
    const poolValues = Array.from({ length: 8 }, (_, i) => pools[i] ?? [0, 0, 1, 0]);
    const groundMaterial = new ShaderMaterial({
      vertexShader: GROUND_VERTEX,
      fragmentShader: GROUND_FRAGMENT,
      uniforms: {
        uGrass: { value: new Color(kit.ground.grass) },
        uShade: { value: new Color(kit.ground.shade) },
        uMoss: { value: new Color(kit.ground.moss) },
        uDirt: { value: new Color(kit.ground.dirt) },
        uLamp: { value: new Color(look.lamp) },
        uHaze: { value: new Color(look.haze) },
        uHazeRange: { value: [HAZE_NEAR, HAZE_FAR] },
        uLane: { value: LANE },
        uPools: { value: poolValues.map(([x, z, r, w]) => new Vector4(x, z, r, w)) },
      },
    });
    owned.push(groundGeometry, groundMaterial);
    staticScene.add(new Mesh(groundGeometry, groundMaterial));

    return {
      staticScene,
      dynamicScene,
      owned,
      lanterns: {
        meshes: lanternMeshes,
        items: swingingLanterns,
        haloCenters: haloCenterAttr,
        haloQuadCount: haloCenters.length,
      },
      timeUniform,
      activeUniform,
      liveUniform,
      dprUniform,
    };
  };

  /** Updates all live 3D lantern transforms, halos and shader uniforms for clock `time`. */
  const poseDynamic = (current: Built, time: number) => {
    // Under reduced motion at rest (`!motion && time === 0`), hold every prop in its
    // calm neutral rest pose and hide animation-only fireflies/sparks (CLAUDE.md rule 5).
    const isAnimatedPose = motion || time !== 0;
    current.timeUniform.value = time;
    current.activeUniform.value = isAnimatedPose ? 1 : 0;
    current.liveUniform.value = isAnimatedPose ? 1 : 0;
    current.dprUniform.value = dpr;

    const { meshes, items, haloCenters } = current.lanterns;
    if (meshes.length === 0) return;

    const haloArr = haloCenters ? (haloCenters.array as Float32Array) : null;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const swing = lanternSwing(time, item.seed, item.pivot.z, isAnimatedPose, item.stringU);
      scratchPos.set(item.pivot.x, item.pivot.y, item.pivot.z + swing.dz);
      scratchEuler.set(swing.rx, item.yaw, swing.rz, "YXZ");
      scratchQuat.setFromEuler(scratchEuler);
      scratchScale.setScalar(item.scale);
      scratchMat.compose(scratchPos, scratchQuat, scratchScale);
      for (let m = 0; m < meshes.length; m++) meshes[m].setMatrixAt(i, scratchMat);

      if (haloArr) {
        scratchHalo.set(0, LANTERN_BODY_OFFSET_Y, 0).applyMatrix4(scratchMat);
        const base = item.haloIndex * 12;
        for (let k = 0; k < 4; k++) {
          haloArr[base + k * 3] = scratchHalo.x;
          haloArr[base + k * 3 + 1] = scratchHalo.y;
          haloArr[base + k * 3 + 2] = scratchHalo.z;
        }
      }
    }
    for (let m = 0; m < meshes.length; m++) meshes[m].instanceMatrix.needsUpdate = true;
    if (haloCenters) haloCenters.needsUpdate = true;
  };

  /** Bakes the static 4x-MSAA street color AND matching hardware depth texture once. */
  const bakeStatic = (current: Built) => {
    renderer.getClearColor(scratchClear);
    const clearAlpha = renderer.getClearAlpha();

    // 1. Crisp 4x-MSAA static street color pass.
    renderer.setRenderTarget(staticTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, false);
    renderer.render(current.staticScene, current.camera);

    // 2. Fast depth-only pass into staticDepthTarget (zero fragment shading / lights).
    current.staticScene.overrideMaterial = depthOnlyMaterial;
    renderer.setRenderTarget(staticDepthTarget);
    renderer.clear(false, true, false);
    renderer.render(current.staticScene, current.camera);
    current.staticScene.overrideMaterial = null;

    renderer.setRenderTarget(null);
    renderer.setClearColor(scratchClear, clearAlpha);
    dirty = false;
  };

  const build = async (planetId: string) => {
    const kit = regionKits[planetId];
    if (!kit) return;
    building = planetId;
    let kitModel: GLTF;
    try {
      kitModel = await loadModel(kit.kit);
    } catch {
      if (building === planetId) building = null;
      failed.add(planetId);
      onChange();
      return;
    }
    if (disposed || building !== planetId) return;
    building = null;
    const camera = new PerspectiveCamera(fovFor(width / height), width / height, 0.1, 120);
    aim(camera);
    const parts = layOut(kit, kitModel, camera);
    const previous = built;
    built = { planetId, camera, ...parts };
    if (previous) teardown(previous);
    dirty = true;
    onChange();
  };

  const ensure = () => {
    if (!wanted || failed.has(wanted)) return;
    if (built?.planetId === wanted || building === wanted) return;
    void build(wanted);
  };

  const shown = () => Boolean(wanted && built && built.planetId === wanted);

  return {
    show(planetId) {
      wanted = planetId && regionKits[planetId] ? planetId : null;
      ensure();
      onChange();
    },
    step(dt) {
      const want = shown() ? 1 : 0;
      if (alpha === want) return false;
      alpha = motion ? (want > alpha ? Math.min(1, alpha + dt * 2.6) : Math.max(0, alpha - dt * 3.2)) : want;
      return true;
    },
    draw(time) {
      if (!built || alpha <= 0.001) return;
      if (dirty) bakeStatic(built);
      poseDynamic(built, time);

      const autoClear = renderer.autoClear;
      renderer.autoClear = false;

      if (alpha >= 0.999) {
        // Fast path (settled): composite baked static street + depth directly to screen,
        // then render the lean dynamic 3D layer with real hardware depth occlusion.
        renderer.render(compositeDirectScene, quadCamera);
        renderer.render(built.dynamicScene, built.camera);
        // Leave a clean depth buffer for layers drawn after the street (diorama, globes, boss).
        renderer.clearDepth();
      } else {
        // Transition path (~0.35s fade): combine static + dynamic in fadeTarget, then fade as one.
        renderer.getClearColor(scratchClear);
        const clearAlpha = renderer.getClearAlpha();
        renderer.setRenderTarget(fadeTarget);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, true, false);
        renderer.render(compositeToFadeScene, quadCamera);
        renderer.render(built.dynamicScene, built.camera);
        renderer.setRenderTarget(null);
        renderer.setClearColor(scratchClear, clearAlpha);

        fadeBlitUniforms.uAlpha.value = alpha;
        renderer.render(fadeBlitScene, quadCamera);
      }

      renderer.autoClear = autoClear;
    },
    settle() {
      alpha = shown() ? 1 : 0;
    },
    setMotion(allowed) {
      motion = allowed;
    },
    resize(w, h, nextDpr) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      dpr = nextDpr;
      const pw = Math.max(2, Math.round(width * dpr));
      const ph = Math.max(2, Math.round(height * dpr));
      staticTarget.setSize(pw, ph);
      staticDepthTarget.setSize(pw, ph);
      fadeTarget.setSize(Math.max(2, Math.round(pw * 0.75)), Math.max(2, Math.round(ph * 0.75)));
      if (built) {
        built.camera.fov = fovFor(width / height);
        built.camera.aspect = width / height;
        aim(built.camera);
      }
      dirty = true;
    },
    restore() {
      dirty = true;
    },
    active() {
      return Boolean(wanted || alpha > 0 || building);
    },
    dispose() {
      disposed = true;
      if (built) teardown(built);
      staticTarget.dispose();
      depthTexture.dispose();
      staticDepthTarget.dispose();
      fadeTarget.dispose();
      depthOnlyMaterial.dispose();
      compositeDirect.dispose();
      compositeToFade.dispose();
      fadeBlit.dispose();
      quad.dispose();
    },
  };
}
