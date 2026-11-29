"use client";
import {
  LinearFilter,
  NearestFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { backdropArt } from "@/lib/express/world/art";
import { biomeFor, chartSky, hasModels, type Rgb } from "./biomes";
import type { DioramaLayer } from "./diorama";
import { combineDioramas } from "./ground-layers";
import { markPaintedFailed, paintedPlanet } from "./painted/art";
import type { BackdropLayer } from "./painted/backdrop";
import type { StreetLayer } from "./street";
import { createGlobeLayer } from "./globes";
import {
  currentBossAnchors,
  currentDiorama,
  currentFigureAnchors,
  markDioramaFailed,
  onAnchorsChange,
} from "./planet-anchors";
import type { BossLayer } from "./boss";
import type { FigureBox, FigureLayer } from "./figure";

/**
 * The world stage: one WebGL canvas that lives behind every Express world screen
 * and survives navigation between them. It paints the sky: in orbit (the star
 * chart and a planet's landing) a painted nebula with parallax stars and the odd
 * comet; on the ground (a region and its levels) the planet's own sky, far
 * ridges and drifting motes. Changing screens animates the sky between the two,
 * with star streaks for travel.
 */

export type StageScene =
  | { kind: "chart" }
  | { kind: "orbit"; planetId: string | null }
  | { kind: "ground"; planetId: string | null }
  /** A lesson in a chapter: its painted backdrop, or the planet's 3D street. */
  | { kind: "street"; planetId: string | null; chapter?: string };

export type WorldStage = {
  setScene(scene: StageScene, options?: { instant?: boolean }): void;
  /** Pointer position in -1..1 on both axes, for parallax. */
  setPointer(x: number, y: number): void;
  /** Freezes the clock at `seconds` (screenshots); null runs it again. */
  setClock(seconds: number | null): void;
  /** False holds every change to one still frame: no glides, fades or travel (reduced motion). */
  setMotion(motion: boolean): void;
  /**
   * False stops the sky's own life (drifting motes, turning planets, the
   * clock) while screen changes still animate: lessons sit on a still sky.
   */
  setAmbient(ambient: boolean): void;
  dispose(): void;
};

const GLSL_NOISE = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = m * p;
    a *= 0.5;
  }
  return v;
}
`;

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** The nebula, painted once per palette into a half-size target. */
const NEBULA = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uAspect;
uniform vec3 uHue;
uniform vec3 uAccent;
uniform vec3 uBase;
uniform float uSeed;
uniform sampler2D uPlateA;
uniform sampler2D uPlateB;
uniform vec2 uScaleA;
uniform vec2 uScaleB;
uniform float uHasA;
uniform float uHasB;
uniform float uBlend;
${GLSL_NOISE}
vec3 procedural();
void main() {
  vec3 proc = procedural();
  vec3 a = uHasA > 0.5 ? texture2D(uPlateA, (vUv - 0.5) * uScaleA + 0.5).rgb : proc;
  vec3 b = uHasB > 0.5 ? texture2D(uPlateB, (vUv - 0.5) * uScaleB + 0.5).rgb : proc;
  gl_FragColor = vec4(mix(a, b, uBlend), 1.0);
}
vec3 procedural() {
  vec2 c = (vUv - 0.5) * uAspect;
  vec2 p = c * 2.4 + vec2(uSeed, uSeed * 0.37);
  vec2 q = vec2(fbm(p), fbm(p + vec2(5.2, 1.3)));
  vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2)), fbm(p + 3.0 * q + vec2(8.3, 2.8)));
  float f = fbm(p + 3.0 * r);
  // A galactic band crossing the sky on a shallow diagonal.
  vec2 dir = normalize(vec2(1.0, 0.5));
  float across = dot(c, vec2(-dir.y, dir.x)) + 0.06 * (q.x - 0.5);
  float band = exp(-across * across * 7.0);
  vec3 col = uBase;
  float cloud = smoothstep(0.36, 0.95, f);
  col = mix(col, uHue * 0.62, cloud * 0.6 * (0.3 + 0.7 * band));
  col = mix(col, uAccent * 0.55, smoothstep(0.55, 0.95, r.y) * 0.4 * band);
  // Dark dust lanes along the band.
  float lane = smoothstep(0.52, 0.8, fbm(p * 2.3 + r * 1.5));
  col *= 1.0 - 0.5 * lane * band;
  col += uHue * 0.08 * band * cloud;
  // Faint gold dust caught in the band.
  float dust = pow(noise(c * 420.0 + uSeed), 22.0) * band;
  col += vec3(1.0, 0.84, 0.52) * dust * 0.55;
  // Vignette keeps the corners quiet behind the controls.
  col *= 1.0 - 0.35 * smoothstep(0.35, 1.05, length(c * vec2(0.8, 1.0)));
  return col;
}
`;

/** The frame: nebula plus stars, comets, travel streaks and the ground sky. */
const COMPOSITE = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uNebula;
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform float uMode;
uniform float uWarp;
uniform vec2 uParallax;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uRidge;
uniform vec3 uMote;
uniform float uMoteDrift;
uniform float uGroundStars;
uniform sampler2D uGround;
${GLSL_NOISE}

float starLayer(vec2 px, float cell, float density, float seed, float bright, out float glint) {
  vec2 g = px / cell;
  vec2 id = floor(g);
  vec2 f = fract(g);
  glint = 0.0;
  float h = hash12(id + seed);
  if (h > density) return 0.0;
  vec2 pos = hash22(id + seed * 1.7) * 0.7 + 0.15;
  float size = mix(0.55, 1.5, pow(hash12(id + seed * 3.1), 4.0)) * bright;
  vec2 d = (f - pos) * cell;
  float tw = 0.62 + 0.38 * sin(uTime * (0.5 + 2.2 * hash12(id + seed * 5.3)) + h * 40.0);
  float s = exp(-dot(d, d) / (size * size)) * tw;
  if (size > 1.25) {
    glint = (exp(-abs(d.x) * 0.7) * exp(-d.y * d.y * 0.6) + exp(-abs(d.y) * 0.7) * exp(-d.x * d.x * 0.6)) * 0.28 * tw;
  }
  return s;
}

float stars(vec2 px, float band, vec2 shift) {
  float g1; float g2; float g3;
  float s = starLayer(px + shift * 3.0, 34.0, 0.16 + 0.22 * band, 11.0, 0.9, g1) * 0.55;
  s += starLayer(px + shift * 7.0, 66.0, 0.22 + 0.25 * band, 23.0, 1.0, g2) * 0.8;
  s += starLayer(px + shift * 13.0, 150.0, 0.28, 37.0, 1.25, g3);
  return s + g2 + g3;
}

float comet(vec2 p, float aspect) {
  float period = 17.0;
  float k = floor((uTime + 6.0) / period);
  float lt = uTime + 6.0 - k * period;
  float dur = 1.9;
  if (lt > dur) return 0.0;
  vec2 rnd = hash22(vec2(k, 4.7));
  vec2 start = vec2(aspect * (0.45 + 0.5 * rnd.x), 1.04 - 0.25 * rnd.y);
  vec2 dir = normalize(vec2(-0.6 - 0.5 * rnd.y, -0.55));
  vec2 head = start + dir * 0.85 * (lt / dur);
  vec2 rel = p - head;
  float along = dot(rel, -dir);
  float perp = dot(rel, vec2(-dir.y, dir.x));
  // Clamped before dividing: behind the head the width would reach zero and
  // turn negative, and 0 * inf paints a black wedge (NaN) across the sky.
  float ahead = max(along, 0.0);
  float tail = step(0.0, along) * exp(-ahead * 9.0) * exp(-perp * perp / (0.000003 + ahead * 0.00005));
  float glow = exp(-dot(rel, rel) / 0.000025);
  float fade = smoothstep(0.0, 0.25, lt) * smoothstep(dur, dur - 0.5, lt);
  return (tail * 0.75 + glow) * fade;
}

float streaks(vec2 c) {
  float ang = atan(c.y, c.x);
  float rad = length(c);
  float bins = 180.0;
  float a = (ang / 6.2831853 + 0.5) * bins;
  float id = floor(a);
  float h = hash12(vec2(id, 7.0));
  if (h > 0.55) return 0.0;
  float z = fract(h * 13.0 + uTime * (0.5 + 1.2 * h));
  float pos = z * 1.3;
  float len = 0.06 + 0.3 * uWarp;
  float body = smoothstep(len, 0.0, pos - rad) * step(rad, pos);
  float thin = pow(1.0 - abs(fract(a) - 0.5) * 2.0, 10.0);
  return body * thin * smoothstep(0.05, 0.4, rad);
}

vec3 orbitSky(vec2 px, vec2 p, float aspect) {
  vec2 nuv = (vUv - 0.5) * 0.96 + 0.5 + uParallax * 0.012;
  vec3 col = texture2D(uNebula, nuv).rgb;
  vec2 c = p - vec2(aspect * 0.5, 0.5);
  vec2 dir = normalize(vec2(1.0, 0.5));
  float across = dot(c, vec2(-dir.y, dir.x));
  float band = exp(-across * across * 7.0);
  col += vec3(0.96, 0.95, 0.92) * stars(px, band, uParallax);
  col += vec3(1.0, 0.93, 0.78) * comet(p, aspect);
  return col;
}

vec3 groundSky(vec2 px, vec2 p, float aspect) {
  // The sky's still picture, and how much of a star shows through its ridges.
  vec4 still = texture2D(uGround, vUv);
  vec3 col = still.rgb;
  float g;
  col += vec3(0.95) * starLayer(px, 46.0, 0.3, 51.0, 0.9, g) * uGroundStars * smoothstep(0.5, 1.0, p.y) * still.a;
  // Drifting motes: lanterns rise, petals and snow fall.
  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    float cell = mix(110.0, 58.0, fl);
    float speed = mix(26.0, 14.0, fl);
    vec2 q = px + vec2(uParallax.x * mix(14.0, 6.0, fl), -uMoteDrift * uTime * speed);
    vec2 id = floor(q / cell);
    vec2 f = fract(q / cell);
    float h = hash12(id + 91.0 + fl * 17.0);
    if (h < 0.3) {
      vec2 pos = hash22(id + 13.0 + fl) * 0.6 + 0.2;
      pos.x += 0.12 * sin(uTime * 0.6 + h * 30.0);
      float r = mix(4.2, 2.0, fl) * (0.7 + 0.6 * hash12(id + 5.0));
      vec2 dd = (f - pos) * cell;
      float m = exp(-dot(dd, dd) / (r * r));
      float flicker = 0.75 + 0.25 * sin(uTime * 2.3 + h * 50.0);
      col += uMote * m * mix(0.85, 0.5, fl) * flicker;
    }
  }
  return col;
}

void main() {
  vec2 px = gl_FragCoord.xy / uDpr;
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2(vUv.x * aspect, vUv.y);
  vec3 col = vec3(0.0);
  if (uMode < 0.999) col += orbitSky(px, p, aspect) * (1.0 - uMode);
  if (uMode > 0.001) col += groundSky(px, p, aspect) * uMode;
  if (uWarp > 0.002) {
    vec2 c = (vUv - 0.5) * vec2(aspect, 1.0);
    col += vec3(0.95, 0.92, 0.85) * streaks(c) * uWarp;
  }
  col += (hash12(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * The part of the ground sky that holds still: gradient, clouds, sun, three
 * ridges with their tree lines, a far pagoda and village lights, painted only
 * when its colours or the parallax change. Alpha is how clear of cloud and
 * ridge a pixel is, so stars added later still set behind them.
 */
const GROUND_STILL = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform vec2 uParallax;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uRidge;
${GLSL_NOISE}

/** A fringe of treetops along a ridge: uneven points, gathered into clumps. */
float treeline(float x, float pitch) {
  float at = x * pitch + noise(vec2(x * pitch * 0.37, 4.0));
  float tip = 1.0 - abs(fract(at) - 0.5) * 2.0;
  float tall = 0.3 + hash12(vec2(floor(at), 2.0));
  return tip * tall * smoothstep(0.35, 0.65, noise(vec2(x * 7.0, 8.0))) / pitch;
}

/** A pagoda's silhouette, its foot at the origin and one unit high: four flared tiers and a spire. */
float pagoda(vec2 q) {
  float inside = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 t = q - vec2(0.0, fi * 0.2);
    float wall = step(abs(t.x), 0.105 - fi * 0.015) * step(0.0, t.y) * step(t.y, 0.13);
    float eave = step(0.12, t.y) * step(t.y, 0.2);
    float reach = (0.2 - fi * 0.028) * (1.0 - (t.y - 0.12) * 7.0);
    eave *= step(abs(t.x), reach + 0.03 * step(t.y, 0.14) * step(reach - 0.02, abs(t.x)));
    inside = max(inside, max(wall, eave));
  }
  return max(inside, step(abs(q.x), 0.012) * step(0.8, q.y) * step(q.y, 1.0));
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2(vUv.x * aspect, vUv.y);
  float hy = 0.31;
  float t = clamp((p.y - hy) / (1.0 - hy), 0.0, 1.0);
  vec3 col = mix(uHorizon, uTop, pow(t, 0.5));
  vec2 sun = vec2(aspect * 0.7 - uParallax.x * 0.01, hy + 0.1);
  float d = length(p - sun);
  col += uGlow * exp(-d * 3.4) * 0.5;
  col = mix(col, uGlow, smoothstep(0.034, 0.028, d) * 0.85);
  float x = p.x;

  // Long bars of cloud, warm underneath where the low light reaches them.
  vec2 cp = vec2(x * 1.5 + uParallax.x * 0.008, p.y * 8.0);
  cp.x += noise(cp * 0.7) * 0.8;
  float body = fbm(cp);
  float band = smoothstep(hy + 0.07, hy + 0.22, p.y) * (1.0 - smoothstep(0.66, 0.92, p.y));
  float cloud = smoothstep(0.5, 0.74, body) * band;
  float underlit = clamp((body - fbm(cp - vec2(0.0, 0.22))) * 4.0 + 0.35, 0.0, 1.0);
  vec3 cloudTone = mix(mix(uTop, uHorizon, 0.45) * 0.86, uHorizon * 0.7 + uGlow * 0.45, underlit * (1.0 - t * 0.7));
  col = mix(col, cloudTone, cloud * 0.62);

  float h0 = hy + 0.16 + 0.13 * fbm(vec2(x * 0.8 + uParallax.x * 0.01, 17.0));
  float h1 = hy + 0.09 + 0.11 * fbm(vec2(x * 1.3 + uParallax.x * 0.02, 3.0)) + treeline(x + uParallax.x * 0.015, 85.0) * 0.55;
  float h2 = hy + 0.01 + 0.07 * fbm(vec2(x * 2.4 + uParallax.x * 0.05, 9.0)) + treeline(x + uParallax.x * 0.02, 46.0) * 0.8;
  vec3 farthest = mix(uRidge, uHorizon, 0.74);
  vec3 far = mix(uRidge, uHorizon, 0.46);
  vec3 near = uRidge * 0.72;

  float hazeCover = smoothstep(h0 + 0.0015, h0 - 0.0015, p.y);
  col = mix(col, farthest, hazeCover);
  // Mist lying in the far valley.
  col = mix(col, uHorizon, exp(-pow((p.y - h1 - 0.012) / 0.03, 2.0)) * 0.3);
  // A pagoda on the middle ridge.
  float tall = 0.085;
  vec2 stand = vec2(aspect * 0.24 - uParallax.x * 0.02, hy + 0.09 + 0.11 * fbm(vec2(aspect * 0.24 * 1.3, 3.0)) - 0.008);
  float tower = pagoda((p - stand) / tall);
  col = mix(col, far * 0.88, tower);

  float farCover = smoothstep(h1 + 0.0015, h1 - 0.0015, p.y);
  float haze = exp(-pow((p.y - h2 - 0.015) / 0.045, 2.0)) * 0.4;
  float nearCover = smoothstep(h2 + 0.0015, h2 - 0.0015, p.y);
  float floorCover = smoothstep(hy + 0.02, hy - 0.12, p.y);
  col = mix(col, far, farCover);
  col = mix(col, mix(uHorizon, far, 0.5), haze);
  col = mix(col, near, nearCover);
  col = mix(col, uRidge * 0.42, floorCover);

  // Lit windows of a village in the near hills.
  vec2 g = vec2(x + uParallax.x * 0.02, p.y) * vec2(150.0, 190.0);
  vec2 lamp = fract(g) - 0.5 - (hash22(floor(g) + 7.0) - 0.5) * 0.8;
  float village = smoothstep(0.58, 0.72, noise(vec2((x + uParallax.x * 0.02) * 5.0, 21.0)));
  float lit = step(0.91, hash12(floor(g) + 3.0)) * (1.0 - smoothstep(0.14, 0.34, length(lamp)));
  col += uGlow * lit * village * nearCover * smoothstep(hy - 0.02, hy + 0.01, p.y) * 0.75;

  // Dithered here, so the cached gradient does not band.
  col += (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
  float clear = (1.0 - cloud * 0.8) * (1.0 - hazeCover) * (1.0 - tower) * (1.0 - farCover) * (1.0 - haze) * (1.0 - nearCover) * (1.0 - floorCover);
  gl_FragColor = vec4(col, clear);
}
`;

const base: Rgb = [0x14 / 255, 0x1c / 255, 0x2e / 255];

type Targets = {
  mode: number;
  hue: Rgb;
  accent: Rgb;
  top: Rgb;
  horizon: Rgb;
  glow: Rgb;
  ridge: Rgb;
  mote: Rgb;
  drift: number;
  groundStars: number;
  plate: { landscape: string; portrait: string } | null;
};

function targetsFor(scene: StageScene): Targets {
  const biome = biomeFor(scene.kind === "chart" ? null : scene.planetId);
  const orbit = scene.kind === "chart" ? chartSky : biome.orbit;
  return {
    mode: scene.kind === "ground" || scene.kind === "street" ? 1 : 0,
    hue: orbit.hue,
    accent: orbit.accent,
    top: biome.ground.top,
    horizon: biome.ground.horizon,
    glow: biome.ground.glow,
    ridge: biome.ground.ridge,
    mote: biome.ground.mote,
    drift: biome.ground.moteDrift,
    groundStars: biome.ground.stars,
    plate: orbit.plate ?? null,
  };
}

/** Ground and street share the planet's sky; moving between them is a walk, not travel. */
const surfaceOf = (scene: StageScene) => (scene.kind === "street" ? "ground" : scene.kind);

const sameScene = (a: StageScene | null, b: StageScene) =>
  !!a &&
  a.kind === b.kind &&
  (a.kind === "chart" || b.kind === "chart" || a.planetId === b.planetId) &&
  (a.kind !== "street" || b.kind !== "street" || a.chapter === b.chapter);

/** The rectangle covering two boxes, a pixel wider all round for antialiased edges. */
function unionBox(a: FigureBox, b: FigureBox) {
  const x = Math.floor(Math.min(a.x, b.x)) - 1;
  const y = Math.floor(Math.min(a.y, b.y)) - 1;
  const right = Math.ceil(Math.max(a.x + a.w, b.x + b.w)) + 1;
  const bottom = Math.ceil(Math.max(a.y + a.h, b.y + b.h)) + 1;
  return { x, y, w: right - x, h: bottom - y };
}

function squareToBox(square: { x: number; y: number; size: number } | null): FigureBox | null {
  return square ? { x: square.x, y: square.y, w: square.size, h: square.size } : null;
}

/**
 * True on a software rasterizer (no usable GPU: a VM, a blocklisted driver, a
 * headless test browser). There every canvas frame recomposites the whole
 * page on the CPU, so a boss idling at 25fps behind a paper starves the page.
 */
function softwareRenderer(renderer: WebGLRenderer) {
  const gl = renderer.getContext();
  let name = String(gl.getParameter(gl.RENDERER) ?? "");
  if (/^webkit webgl$/i.test(name)) {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) ?? "");
  }
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

/**
 * A computer, by its primary pointer. It gets frame rate over battery: the
 * discrete GPU is asked for and the world draws every display frame, where a
 * phone or tablet keeps to about 30fps (owner, 2026-11-29). The browser and
 * system still choose the card.
 */
const onDesktop = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/** Returns null when WebGL is unavailable; the host keeps its static ground then. */
export function createWorldStage(canvas: HTMLCanvasElement): WorldStage | null {
  let renderer: WebGLRenderer;
  const desktop = onDesktop();
  try {
    // preserveDrawingBuffer keeps the last frame readable, so a view-transition
    // snapshot of the page never catches a cleared (black) canvas.
    renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: desktop ? "high-performance" : "low-power", preserveDrawingBuffer: true });
  } catch {
    return null;
  }
  renderer.outputColorSpace = SRGBColorSpace;
  const software = softwareRenderer(renderer);
  /** Draw on every display frame; never where every frame costs the CPU a recomposite. */
  const everyFrame = desktop && !software;
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new PlaneGeometry(2, 2);
  const nebulaTarget = new WebGLRenderTarget(2, 2, { minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const groundTarget = new WebGLRenderTarget(2, 2, { minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
  /** What the ground sky's still picture was last painted with; "" to paint it again. */
  let groundPainted = "";
  const nebulaUniforms = {
    uAspect: { value: new Vector2(1, 1) },
    uHue: { value: new Vector3() },
    uAccent: { value: new Vector3() },
    uBase: { value: new Vector3(...base) },
    uSeed: { value: 3.7 },
    uPlateA: { value: null as Texture | null },
    uPlateB: { value: null as Texture | null },
    uScaleA: { value: new Vector2(1, 1) },
    uScaleB: { value: new Vector2(1, 1) },
    uHasA: { value: 0 },
    uHasB: { value: 0 },
    uBlend: { value: 0 },
  };
  /** Two plate slots: the one shown and the one fading in, so plates crossfade. */
  type Slot = { url: string | null; texture: Texture | null };
  const slots: [Slot, Slot] = [{ url: null, texture: null }, { url: null, texture: null }];
  let shownSlot = 0;
  let blend = 0;
  const loader = new TextureLoader();
  /** Cover-fits a plate to the canvas (like `object-fit: cover`). */
  const coverScale = (texture: Texture | null, out: Vector2) => {
    const image = texture?.image as { width: number; height: number } | undefined;
    if (!image || !width || !height) return out.set(1, 1);
    const plate = image.width / image.height;
    const screen = width / height;
    return screen > plate ? out.set(1, plate / screen) : out.set(screen / plate, 1);
  };
  const syncPlates = () => {
    nebulaUniforms.uPlateA.value = slots[0].texture;
    nebulaUniforms.uPlateB.value = slots[1].texture;
    nebulaUniforms.uHasA.value = slots[0].texture ? 1 : 0;
    nebulaUniforms.uHasB.value = slots[1].texture ? 1 : 0;
    coverScale(slots[0].texture, nebulaUniforms.uScaleA.value);
    coverScale(slots[1].texture, nebulaUniforms.uScaleB.value);
    nebulaDirty = true;
  };
  /** Shows the plate for the current scene and shape, crossfading from the last. */
  const wantPlate = () => {
    const url = target.plate ? (width / Math.max(1, height) < 0.9 ? target.plate.portrait : target.plate.landscape) : null;
    if (slots[shownSlot].url === url) return;
    const next = 1 - shownSlot;
    const slot = slots[next];
    if (slot.url === url && (slot.texture || !url)) {
      shownSlot = next;
      request();
      return;
    }
    slot.url = url;
    if (!url) {
      slot.texture?.dispose();
      slot.texture = null;
      syncPlates();
      shownSlot = next;
      request();
      return;
    }
    loader.load(url, (texture) => {
      if (disposed || slot.url !== url) {
        texture.dispose();
        return;
      }
      texture.minFilter = LinearFilter;
      texture.generateMipmaps = false;
      slot.texture?.dispose();
      slot.texture = texture;
      syncPlates();
      shownSlot = next;
      request();
    });
  };
  const nebulaScene = new Scene();
  nebulaScene.add(new Mesh(quad, new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: NEBULA, uniforms: nebulaUniforms, blending: NoBlending, depthTest: false, depthWrite: false })));
  const uniforms = {
    uNebula: { value: nebulaTarget.texture },
    uGround: { value: groundTarget.texture },
    uRes: { value: new Vector2(1, 1) },
    uDpr: { value: 1 },
    uTime: { value: 0 },
    uMode: { value: 0 },
    uWarp: { value: 0 },
    uParallax: { value: new Vector2() },
    uTop: { value: new Vector3() },
    uHorizon: { value: new Vector3() },
    uGlow: { value: new Vector3() },
    uRidge: { value: new Vector3() },
    uMote: { value: new Vector3() },
    uMoteDrift: { value: 1 },
    uGroundStars: { value: 0 },
  };
  const scene = new Scene();
  scene.add(new Mesh(quad, new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: COMPOSITE, uniforms, blending: NoBlending, depthTest: false, depthWrite: false })));
  const groundScene = new Scene();
  const { uRes, uParallax, uTop, uHorizon, uGlow, uRidge } = uniforms;
  groundScene.add(new Mesh(quad, new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: GROUND_STILL, uniforms: { uRes, uParallax, uTop, uHorizon, uGlow, uRidge }, blending: NoBlending, depthTest: false, depthWrite: false })));
  // The planets, painted over the sky where the screen's anchors sit.
  const globes = createGlobeLayer(renderer, canvas, () => redraw());
  // A region's diorama, loaded once a trail asks for one: the 3D scene, or the
  // painted one on trial (`painted/art.ts`).
  const dioramaLayers: DioramaLayer[] = [];
  const diorama = combineDioramas(dioramaLayers);
  const dioramaChunks: Record<"three" | "painted", "idle" | "loading" | "ready" | "failed"> = { three: "idle", painted: "idle" };
  const ensureDiorama = () => {
    const spec = currentDiorama();
    if (!spec) return;
    const kind = paintedPlanet(spec.planetId) ? "painted" : "three";
    if (dioramaChunks[kind] === "ready" || dioramaChunks[kind] === "loading") return;
    // Without the diorama's code no region can be laid in 3D: each trail that
    // asks is told so, and draws itself flat (a reload tries afresh).
    if (dioramaChunks[kind] === "failed") return markDioramaFailed(spec.planetId);
    dioramaChunks[kind] = "loading";
    const load = kind === "painted" ? import("./painted/layer").then((m) => m.createPaintedDiorama) : import("./diorama").then((m) => m.createDiorama);
    load
      .then((create) => {
        if (disposed) return;
        const layer = create(renderer, canvas, () => redraw());
        layer.setMotion(motion);
        layer.resize(width, height, uniforms.uDpr.value);
        dioramaLayers.push(layer);
        dioramaChunks[kind] = "ready";
        request();
      })
      .catch(() => {
        // The painted scene falls back to the 3D one.
        if (kind === "painted") {
          markPaintedFailed();
          return request();
        }
        dioramaChunks[kind] = "failed";
        const now = currentDiorama();
        if (now) markDioramaFailed(now.planetId);
      });
  };
  // The planet's lesson street, loaded the first time a lesson needs one.
  let street: StreetLayer | null = null;
  let streetLoading = false;
  let streetPlanet: string | null = null;
  const ensureStreet = () => {
    if (street || streetLoading || !streetPlanet) return;
    streetLoading = true;
    import("./street")
      .then(({ createStreet }) => {
        if (disposed) return;
        street = createStreet(renderer, () => redraw());
        street.setMotion(motion);
        street.resize(width, height, uniforms.uDpr.value);
        street.show(streetPlanet);
        request();
      })
      .catch(() => {
        // Left loading: a chunk that failed once is not asked for every frame.
      });
  };
  // A chapter's painted backdrop, loaded the first time a lesson needs one.
  let backdrop: BackdropLayer | null = null;
  let backdropLoading = false;
  let backdropWanted: { url: string; mote: Rgb } | null = null;
  const ensureBackdrop = () => {
    if (backdrop || backdropLoading || !backdropWanted) return;
    backdropLoading = true;
    import("./painted/backdrop")
      .then(({ createBackdrop }) => {
        if (disposed) return;
        backdrop = createBackdrop(renderer, () => redraw());
        backdrop.setMotion(motion);
        backdrop.resize(width, height);
        backdrop.show(backdropWanted?.url ?? null, backdropWanted?.mote ?? [1, 0.8, 0.5]);
        request();
      })
      .catch(() => {
        // Left loading: the screens keep the sky.
      });
  };
  // The boss on a duel or boss screen, loaded the first time one marks its square.
  let boss: BossLayer | null = null;
  /** Where the boss was last painted, so a partial redraw also clears its old square. */
  let bossDrawn: FigureBox | null = null;
  let bossLoading = false;
  /** The boss's own clock: it idles on fight screens while the sky behind it holds still. */
  let bossClock = 0;
  const ensureBoss = () => {
    if (boss || bossLoading || currentBossAnchors().size === 0) return;
    bossLoading = true;
    import("./boss")
      .then(({ createBossLayer }) => {
        if (disposed) return;
        boss = createBossLayer(renderer, canvas, () => redraw());
        boss.resize(width, height, uniforms.uDpr.value);
        request();
      })
      .catch(() => {
        // Left loading: the screens keep the boss's still.
      });
  };
  // Live 3D cast figures (Ge-chan on LevelClear and practice), loaded on demand.
  let figure: FigureLayer | null = null;
  let figureDrawn: FigureBox | null = null;
  let figureLoading = false;
  let figureClock = 0;
  const ensureFigure = () => {
    if (figure || figureLoading || currentFigureAnchors().size === 0) return;
    figureLoading = true;
    import("./figure")
      .then(({ createFigureLayer }) => {
        if (disposed) return;
        figure = createFigureLayer(renderer, canvas, () => redraw());
        figure.resize(width, height, uniforms.uDpr.value);
        request();
      })
      .catch(() => {
        // Left loading: screens keep the character's still fallback.
      });
  };
  let prefetch: ReturnType<typeof setTimeout> | null = null;

  let current: StageScene | null = null;
  let target = targetsFor({ kind: "chart" });
  const state = { ...target, hue: [...target.hue] as number[], accent: [...target.accent] as number[] };
  const live = {
    top: [...target.top],
    horizon: [...target.horizon],
    glow: [...target.glow],
    ridge: [...target.ridge],
    mote: [...target.mote],
  };
  let nebulaDirty = true;
  let warp = 0;
  const pointer = new Vector2();
  const parallax = new Vector2();
  let frozen: number | null = null;
  let motion = true;
  let ambient = true;
  let clock = 0;
  let last = performance.now();
  let frame = 0;
  let lastDraw = 0;
  let didDraw = false;
  let swapMs = 16;
  /** A resize clears the canvas, and a layer can finish loading: draw once even on a still sky. */
  let needsDraw = true;
  let disposed = false;
  let width = 0;
  let height = 0;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (w === width && h === height && uniforms.uDpr.value === dpr) return;
    width = w;
    height = h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h);
    uniforms.uDpr.value = dpr;
    nebulaTarget.setSize(Math.max(2, Math.round((w * dpr) / 2)), Math.max(2, Math.round((h * dpr) / 2)));
    // One texel per canvas pixel, so the ridge lines stay sharp.
    const drawn = renderer.getDrawingBufferSize(new Vector2());
    groundTarget.setSize(drawn.x, drawn.y);
    groundPainted = "";
    nebulaUniforms.uAspect.value.set(w / h, 1);
    globes.resize(w, h, dpr);
    diorama.resize(w, h, dpr);
    street?.resize(w, h, dpr);
    backdrop?.resize(w, h);
    boss?.resize(w, h, dpr);
    figure?.resize(w, h, dpr);
    syncPlates();
    wantPlate();
    nebulaDirty = true;
    needsDraw = true;
    request();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const approach = (from: number[], to: Rgb, k: number) => {
    let moving = false;
    for (let i = 0; i < 3; i++) {
      const next = from[i] + (to[i] - from[i]) * k;
      if (Math.abs(to[i] - next) > 0.002) moving = true;
      from[i] = Math.abs(to[i] - next) > 0.002 ? next : to[i];
    }
    return moving;
  };

  /** Advances the sky by `dt` seconds; true while anything is still moving. */
  const step = (dt: number) => {
    const k = 1 - Math.exp(-dt * 3.2);
    let moving = false;
    if (approach(state.hue, target.hue, k)) moving = true;
    if (approach(state.accent, target.accent, k)) moving = true;
    if (moving) nebulaDirty = true;
    for (const key of ["top", "horizon", "glow", "ridge", "mote"] as const) {
      if (approach(live[key], target[key], k)) moving = true;
    }
    const modeNext = state.mode + (target.mode - state.mode) * (1 - Math.exp(-dt * 2.6));
    state.mode = Math.abs(target.mode - modeNext) < 0.002 ? target.mode : modeNext;
    if (state.mode !== target.mode) moving = true;
    state.groundStars += (target.groundStars - state.groundStars) * k;
    state.drift = target.drift;
    warp *= Math.exp(-dt * 2.4);
    if (warp < 0.002) warp = 0;
    else moving = true;
    parallax.lerp(pointer, 1 - Math.exp(-dt * 2));
    const blendNext = blend + (shownSlot - blend) * (1 - Math.exp(-dt * 2.2));
    blend = Math.abs(shownSlot - blendNext) < 0.002 ? shownSlot : blendNext;
    if (blend !== shownSlot) {
      moving = true;
      nebulaDirty = true;
    }
    if (globes.step(dt)) moving = true;
    if (diorama.step(dt)) moving = true;
    if (street?.step(dt)) moving = true;
    if (backdrop?.step(dt)) moving = true;
    return moving;
  };

  /**
   * Draws the layers. With `clip`, only that square is redrawn and the rest of
   * the canvas keeps its last frame (the drawing buffer is preserved): an
   * idling boss in front of a still sky costs its own square, not the screen.
   */
  const draw = (clip: { x: number; y: number; w: number; h: number } | null = null) => {
    if (disposed || width === 0) return;
    if (clip) {
      renderer.setScissor(clip.x, height - clip.y - clip.h, clip.w, clip.h);
      renderer.setScissorTest(true);
    }
    nebulaUniforms.uHue.value.set(state.hue[0], state.hue[1], state.hue[2]);
    nebulaUniforms.uAccent.value.set(state.accent[0], state.accent[1], state.accent[2]);
    nebulaUniforms.uBlend.value = blend;
    if (nebulaDirty) {
      renderer.setRenderTarget(nebulaTarget);
      renderer.render(nebulaScene, camera);
      renderer.setRenderTarget(null);
      nebulaDirty = false;
    }
    uniforms.uTime.value = frozen ?? clock;
    uniforms.uMode.value = state.mode;
    uniforms.uWarp.value = warp;
    uniforms.uParallax.value.copy(parallax);
    uniforms.uTop.value.set(live.top[0], live.top[1], live.top[2]);
    uniforms.uHorizon.value.set(live.horizon[0], live.horizon[1], live.horizon[2]);
    uniforms.uGlow.value.set(live.glow[0], live.glow[1], live.glow[2]);
    uniforms.uRidge.value.set(live.ridge[0], live.ridge[1], live.ridge[2]);
    uniforms.uMote.value.set(live.mote[0], live.mote[1], live.mote[2]);
    uniforms.uMoteDrift.value = state.drift;
    uniforms.uGroundStars.value = state.groundStars;
    if (state.mode > 0.001) {
      const painted = `${live.top}|${live.horizon}|${live.glow}|${live.ridge}|${parallax.x.toFixed(3)}`;
      if (painted !== groundPainted) {
        renderer.setRenderTarget(groundTarget);
        renderer.render(groundScene, camera);
        renderer.setRenderTarget(null);
        groundPainted = painted;
      }
    }
    renderer.render(scene, camera);
    // Planets turn, the street breathes and characters idle with the clock; motion off holds still.
    const time = frozen ?? (motion ? clock : 0);
    street?.draw(time);
    backdrop?.draw(time);
    diorama.draw(time);
    globes.draw(time);
    boss?.draw(frozen ?? bossClock, motion && frozen === null);
    figure?.draw(frozen ?? (motion && !software ? figureClock : 0), {
      animated: (frozen !== null && frozen > 0) || (motion && !software),
      deterministic: frozen !== null || !motion || software,
    });
    if (clip) renderer.setScissorTest(false);
  };

  const tick = (now: number) => {
    frame = 0;
    if (disposed || document.hidden) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    // Without a GPU every canvas frame recomposites the whole page on the CPU,
    // so the world holds its resting picture there (it still follows layout).
    const live = motion && ambient && frozen === null && !software;
    // The clock (motes, living street, turning planets, idling characters) runs only while alive.
    if (live) clock += dt;
    // The boss and live figures idle whenever motion is allowed, even in front of a still sky;
    // without a GPU they hold their rest pose (still following layout).
    // A burning card or a reveal beat still plays there: it is short.
    const bossShowing = motion && frozen === null && (boss?.showing() ?? false);
    const bossIdling = bossShowing && (!software || (boss?.busy() ?? false));
    if (bossShowing && !software) bossClock += dt;
    const figureIdling = motion && frozen === null && !software && (figure?.showing() ?? false);
    if (figureIdling) figureClock += dt;
    // Anchors are read every frame: layout, scrolling and CSS motion
    // move them without telling anyone.
    ensureDiorama();
    ensureStreet();
    ensureBackdrop();
    ensureBoss();
    ensureFigure();
    const globesMoved = globes.measure();
    const dioramaMoved = diorama.measure();
    const bossMoved = boss?.measure() ?? false;
    const figureMoved = figure?.measure() ?? false;
    const moved = globesMoved || dioramaMoved || bossMoved || figureMoved;
    const moving = step(dt);
    if (didDraw) {
      swapMs = swapMs * 0.6 + Math.min(200, now - lastDraw) * 0.4;
      didDraw = false;
    }
    // A desktop draws ambient life every display frame. Elsewhere the sky and
    // street run at ~30fps, and a boss or figure idling alone in front of a
    // still sky at ~25fps, redrawn only where it was and where it is. A slow
    // GPU paces the street from the frame time observed after a draw, so input
    // never stalls. Transitions and moving planets always get every frame.
    const ambientMs = (street?.active() || backdrop?.active()) && swapMs > 28 ? Math.min(160, swapMs * 2.2) : everyFrame ? 0 : 32;
    const spriteIdling = bossIdling || figureIdling;
    if (moving || moved || needsDraw || (live && now - lastDraw > ambientMs) || (spriteIdling && now - lastDraw > (everyFrame ? 0 : 40))) {
      const staticBg = !moving && !globesMoved && !dioramaMoved && !needsDraw && !live;
      const bossBox = squareToBox(boss?.box() ?? null);
      const figureBox = figure?.box() ?? null;
      const bossOnly = staticBg && !figureIdling && !figureMoved && (bossIdling || bossMoved) && !figureBox && !figureDrawn;
      const figureOnly = staticBg && !bossIdling && !bossMoved && (figureIdling || figureMoved) && !bossBox && !bossDrawn;
      const clip = bossOnly && bossBox && bossDrawn
        ? unionBox(bossDrawn, bossBox)
        : figureOnly && figureBox && figureDrawn
          ? unionBox(figureDrawn, figureBox)
          : null;
      draw(clip);
      bossDrawn = bossBox;
      figureDrawn = figureBox;
      lastDraw = now;
      didDraw = true;
      needsDraw = false;
    }
    // Anchors are tracked every frame while mounted (scroll/CSS transforms under the sticky sky).
    if (live || moving || globes.active() || diorama.active() || boss?.active() || figure?.active()) {
      frame = requestAnimationFrame(tick);
    }
  };

  function request() {
    if (disposed || frame || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  /** A layer changed what it shows (a texture or model arrived): paint it even on a still sky. */
  function redraw() {
    needsDraw = true;
    request();
  }

  /** Snaps every value to its target and draws once. */
  const settle = () => {
    state.hue = [...target.hue];
    state.accent = [...target.accent];
    state.mode = target.mode;
    state.groundStars = target.groundStars;
    state.drift = target.drift;
    for (const key of ["top", "horizon", "glow", "ridge", "mote"] as const) live[key] = [...target[key]];
    warp = 0;
    nebulaDirty = true;
    parallax.copy(pointer);
    blend = shownSlot;
    globes.measure();
    globes.settle();
    diorama.measure();
    diorama.settle();
    street?.settle();
    backdrop?.settle();
    boss?.measure();
    figure?.measure();
    draw();
  };

  const onLost = (event: Event) => {
    event.preventDefault();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    // The boss and figure boxes show their stills until the context is back.
    boss?.lost();
    figure?.lost();
  };
  const onRestored = () => {
    nebulaDirty = true;
    groundPainted = "";
    globes.restore();
    // The street was painted once; a lost context took it, so paint it again.
    street?.restore();
    backdrop?.restore();
    diorama.restore();
    figure?.restore();
    redraw();
  };
  const onVisibility = () => {
    if (document.hidden) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    last = performance.now();
    redraw();
  };
  const stopWatching = onAnchorsChange(() => request());
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  resize();

  return {
    setScene(next, options) {
      if (sameScene(current, next)) return;
      const previous = current;
      current = next;
      target = targetsFor(next);
      // From a planet's landing, fetch its region models while the learner reads.
      if (next.kind !== "chart" && next.planetId && hasModels(next.planetId) && !paintedPlanet(next.planetId) && !prefetch) {
        const planetId = next.planetId;
        prefetch = setTimeout(() => {
          import("./kit").then(({ prefetchKit }) => prefetchKit(planetId)).catch(() => {});
        }, 1500);
      }
      const lesson = next.kind === "street" ? next.planetId : null;
      const painted = lesson !== null && paintedPlanet(lesson);
      streetPlanet = lesson && !painted && hasModels(lesson) ? lesson : null;
      street?.show(streetPlanet);
      ensureStreet();
      backdropWanted = painted && next.kind === "street" ? { url: backdropArt(lesson, next.chapter ?? "r01"), mote: biomeFor(lesson).ground.mote } : null;
      backdrop?.show(backdropWanted?.url ?? null, backdropWanted?.mote ?? [1, 0.8, 0.5]);
      ensureBackdrop();
      wantPlate();
      if (options?.instant || !previous || !motion) {
        settle();
        return;
      }
      // Travel between orbit screens, or down to and up from the ground, streaks the stars.
      if (surfaceOf(previous) !== surfaceOf(next)) warp = 1;
      request();
    },
    setPointer(x, y) {
      pointer.set(x, y);
      if (motion && ambient && frozen === null) request();
    },
    setClock(seconds) {
      frozen = seconds;
      if (seconds !== null) settle();
      request();
    },
    setMotion(value) {
      if (motion === value) return;
      motion = value;
      globes.setMotion(value);
      diorama.setMotion(value);
      street?.setMotion(value);
      backdrop?.setMotion(value);
      if (!value) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        settle();
        // Keep watching anchors so a still sky still follows layout and scrolling.
        if (globes.active() || diorama.active() || boss?.active() || figure?.active()) request();
      } else request();
    },
    setAmbient(value) {
      if (ambient === value) return;
      ambient = value;
      request();
    },
    dispose() {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      stopWatching();
      globes.dispose();
      diorama.dispose();
      street?.dispose();
      backdrop?.dispose();
      boss?.dispose();
      figure?.dispose();
      if (prefetch) clearTimeout(prefetch);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      nebulaTarget.dispose();
      groundTarget.dispose();
      for (const slot of slots) slot.texture?.dispose();
      quad.dispose();
      scene.traverse((object) => {
        if (object instanceof Mesh) (object.material as ShaderMaterial).dispose();
      });
      nebulaScene.traverse((object) => {
        if (object instanceof Mesh) (object.material as ShaderMaterial).dispose();
      });
      renderer.dispose();
    },
  };
}
