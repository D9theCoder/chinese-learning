import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshToonMaterial,
  NormalBlending,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderTarget,
  type Material,
  type Object3D,
  type WebGLRenderer,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { regionKits, type RegionKit } from "./biomes";
import { bossPose } from "@/lib/express/world/boss-pose";
import type { GeChanExpression } from "@/lib/express/world/ge-chan-pose";
import { animateBoss, mergeBoss, rigBoss, type BossRig } from "./boss-rig";
import {
  animateGeChanPuppet,
  createGeChanPuppet,
  loadGeChanPuppet,
  setGeChanPuppetExpression,
  type GeChanPuppet,
  type GeChanPuppetAssets,
} from "./ge-chan-puppet";
import { loadModel, NOISE, outline, seeded, UV_VERTEX } from "./kit";
import { contactShadows, makeMound, makeMoundMaterial, makePond, makeTufts, MEADOW_FRAGMENT, meadowUniforms } from "./meadow";
import { GLOW_BLENDING, mergeStatic } from "./merge";
import { createStillCache } from "./still-cache";
import { buildCountry, type Country } from "./country";
import { paintedPlanet } from "./painted/art";
import { currentDiorama, dioramaFailed, markDioramaFailed, type DioramaSpec, type DioramaStop } from "./planet-anchors";

/**
 * A region as a little 3D world (owner, 2026-11-26: "inside a planet ... the
 * planet environment", a winding stage path with Ge-chan standing on the
 * current stage). The scene is drawn by the world stage under the trail's
 * links: an orthographic camera pitched down at the ground maps a ground point
 * to exactly the screen point of the link above it, so every pad sits under
 * its stop and the scene scrolls with the page. It renders into its own
 * multisampled target and is laid over the sky as one layer, cropped to the
 * trail's scrolling area and faded in whole.
 */

/** Camera pitch: how far the camera looks down at the ground. */
const PITCH = 0.62;
const SIN = Math.sin(PITCH);
const COS = Math.cos(PITCH);
/** Pixels per world unit: a stage pad (1 unit across) is about as wide as a stop's link. */
const K = 68;
const PAD_TOP = 0.12;
const MASCOT_SCALE = 1.25;
const BOSS_SCALE = 1.45;
const BOSS_PAD_SCALE = 0.62;
const BOSS_PAD_TOP = 0.79 * BOSS_PAD_SCALE;
const BOSS_BODY = 0.72 * BOSS_SCALE;
/** One hop from a pad to the next; a longer way is several hops. */
const HOP_SECONDS = 0.6;
/** A lantern catching light: it flares past its lit glow, then settles. */
const IGNITE_SECONDS = 0.7;
/** The boss arena's lanterns light this long after a cleared region fades in. */
const ARENA_IGNITE_DELAY = 0.8;
/** An unlit lantern's paper. */
const UNLIT_PAPER = "#7a6a55";
/** Matches Tailwind's `--breakpoint-lg: 1040px` in app/styles/tokens.css. */
const DESKTOP_QUERY = "(min-width: 1040px)";

/** The ground point (world units) whose point `h` units up shows at trail pixel (x, y). */
const groundAt = (x: number, y: number, h = 0) => new Vector3(x / K, 0, (y / K + h * COS) / SIN);

/* ---- Shaders --------------------------------------------------------------- */


const PATH_VERTEX = /* glsl */ `
attribute float aProg;
attribute float aSide;
attribute float aLit;
varying float vProg;
varying float vSide;
varying float vLit;
varying vec2 vXZ;
void main() {
  vProg = aProg;
  vSide = aSide;
  vLit = aLit;
  vXZ = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** The path: packed earth laid with cobbles and edge stones; walked ground warm, the way ahead dim. */
const PATH_FRAGMENT = /* glsl */ `
uniform vec3 uDirt;
uniform vec3 uWalked;
uniform float uReached;
varying float vProg;
varying float vSide;
varying float vLit;
varying vec2 vXZ;
${NOISE}
void main() {
  float edge = abs(vSide);
  float grain = fbm2(vXZ * 3.0);
  vec3 dirt = uDirt * (0.82 + 0.3 * grain) * (0.92 + 0.16 * noise2(vXZ * 17.0));
  dirt *= mix(1.0, 0.6, smoothstep(0.55, 1.0, edge));
  // Rounded cobbles in staggered courses, each its own tone, lit along the top.
  vec2 at = vXZ * vec2(7.0, 8.5) + (vec2(noise2(vXZ * 5.0), noise2(vXZ * 5.0 + 9.0)) - 0.5) * 0.7;
  float row = floor(at.y);
  at.x += hash12(vec2(row, 3.0)) * 5.0;
  vec2 id = vec2(floor(at.x), row);
  vec2 f = fract(at) - 0.5;
  float stone = (1.0 - smoothstep(0.34, 0.46, length(f * vec2(1.0, 1.08)))) * step(0.12, hash12(id + 5.0));
  stone *= 1.0 - smoothstep(0.55, 0.75, edge);
  vec3 cobble = dirt * (1.1 + 0.42 * hash12(id) - 0.5 * f.y) + 0.02;
  dirt = mix(dirt * (1.0 - 0.18 * (1.0 - smoothstep(0.55, 0.75, edge))), cobble, stone * 0.85);
  // A line of larger stones along each edge.
  vec2 kerbAt = vec2(vXZ.x * 5.2 + vXZ.y * 2.6, (edge - 0.82) * 4.2);
  float kerb = (1.0 - smoothstep(0.34, 0.46, abs(kerbAt.y))) * (1.0 - smoothstep(0.36, 0.47, abs(fract(kerbAt.x) - 0.5)));
  dirt = mix(dirt, uDirt * (1.05 + 0.5 * hash12(vec2(floor(kerbAt.x), sign(vSide)))), kerb * 0.8);
  // Walked up to the stop reached; on a map, each road from a lit capital to the next.
  float walked = max(1.0 - smoothstep(uReached - 0.04, uReached + 0.04, vProg), vLit);
  vec3 col = mix(dirt * 0.62, mix(dirt, uWalked, 0.5), walked);
  // A thread of gold dust down the middle of the walked way.
  col += uWalked * walked * (1.0 - smoothstep(0.0, 0.16, edge)) * 0.3;
  gl_FragColor = vec4(col, 1.0);
}
`;

const BLOB_FRAGMENT = /* glsl */ `
uniform float uStrength;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  gl_FragColor = vec4(0.0, 0.0, 0.0, (1.0 - smoothstep(0.2, 1.0, d)) * uStrength);
}
`;

const GLOW_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  gl_FragColor = vec4(uColor * exp(-d * d * 5.0) * uStrength, 1.0);
}
`;


/** Lays the scene over the sky: cropped to the trail's scroller, faded at its top, in sRGB. */
const COMPOSITE_FRAGMENT = /* glsl */ `
uniform sampler2D uScene;
uniform vec4 uCrop;
uniform vec2 uRes;
uniform float uAlpha;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uScene, vUv);
  vec2 px = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);
  float crop = smoothstep(uCrop.y, uCrop.y + 36.0, px.y) * step(px.y, uCrop.w) * step(uCrop.x, px.x) * step(px.x, uCrop.z);
  // The far ground dims a little into the dusk.
  float far = mix(0.84, 1.0, smoothstep(uCrop.y, uCrop.y + 220.0, px.y));
  // The ground is solid wherever the scene drew: no sky showing through as haze.
  float solid = smoothstep(0.0, 0.2, c.a);
  gl_FragColor = vec4(c.rgb / max(c.a, 1e-4) * far, solid * crop * uAlpha);
  #include <colorspace_fragment>
}
`;

/* ---- Layout ------------------------------------------------------------------ */

type Placed = { x: number; y: number };


type Prop = { name: string; scale: number; height: number; radius: number; weight: number; turn: number };
/** Scenery from the kit: height and radius in world units after scaling. */
const PROPS: Prop[] = [
  { name: "willow", scale: 0.62, height: 1.9, radius: 0.72, weight: 3, turn: Math.PI },
  { name: "pine", scale: 0.6, height: 1.7, radius: 0.62, weight: 3, turn: Math.PI },
  { name: "house_a", scale: 0.5, height: 1.2, radius: 0.75, weight: 2, turn: 0.35 },
  { name: "house_b", scale: 0.48, height: 1.45, radius: 0.62, weight: 2, turn: 0.35 },
  { name: "pavilion", scale: 0.5, height: 1.4, radius: 0.7, weight: 1, turn: 0.3 },
  { name: "lantern_string", scale: 0.55, height: 1.3, radius: 0.9, weight: 1, turn: 0.2 },
  { name: "bush", scale: 0.75, height: 0.4, radius: 0.38, weight: 4, turn: Math.PI },
  { name: "rock_a", scale: 0.6, height: 0.32, radius: 0.33, weight: 2, turn: Math.PI },
  { name: "rock_b", scale: 0.6, height: 0.25, radius: 0.33, weight: 2, turn: Math.PI },
];

/** Screen boxes (trail pixels) that scenery must not cover: links, plaques and the path. */
type Keep = { x0: number; y0: number; x1: number; y1: number };

function keepOut(points: Placed[], stops: readonly DioramaStop[], desktop: boolean): Keep[] {
  return points.flatMap((point, index) => {
    const stop = stops[index];
    const boss = stop?.kind === "boss";
    const half = boss ? 78 : 46;
    const boxes: Keep[] = [{ x0: point.x - half, y0: point.y - (boss ? 150 : 96), x1: point.x + half, y1: point.y + half }];
    const side = stop ? (desktop ? stop.label.desktop : stop.label.phone) : "below";
    if (side === "left") boxes.push({ x0: point.x - 230, y0: point.y - 34, x1: point.x, y1: point.y + 34 });
    if (side === "right") boxes.push({ x0: point.x, y0: point.y - 34, x1: point.x + 230, y1: point.y + 34 });
    if (side === "below") boxes.push({ x0: point.x - 90, y0: point.y, x1: point.x + 90, y1: point.y + 84 });
    return boxes;
  });
}

/** On a map: each capital's plaza, lantern and town, and its plaque when it shows one (128px wide). */
function mapKeepOut(points: Placed[], stops: readonly DioramaStop[], desktop: boolean): Keep[] {
  return points.flatMap((point, index) => {
    const boxes: Keep[] = [{ x0: point.x - 44, y0: point.y - 64, x1: point.x + 44, y1: point.y + 26 }];
    const stop = stops[index];
    const side = stop ? (desktop ? stop.label.desktop : stop.label.phone) : "none";
    if (side !== "none") boxes.push({ x0: point.x - 66, y0: point.y + 22, x1: point.x + 66, y1: point.y + 76 });
    return boxes;
  });
}

/* ---- The layer ---------------------------------------------------------------- */

export type DioramaLayer = {
  /** Reads the trail's boxes; true when the scene moved, was rebuilt or left. */
  measure(): boolean;
  /** Advances the hop, the fade and the characters; true while anything is moving. */
  step(dt: number): boolean;
  draw(time: number): void;
  settle(): void;
  setMotion(allowed: boolean): void;
  resize(width: number, height: number, dpr: number): void;
  /** Repaints the cached scenery after the WebGL context comes back. */
  restore(): void;
  active(): boolean;
  dispose(): void;
};

type Built = {
  signature: string;
  spec: DioramaSpec;
  root: Group;
  disposables: { dispose(): void }[];
  mascotAnchor: Group | null;
  mascotPuppet: GeChanPuppet | null;
  mascotRest: GeChanExpression;
  shadow: Mesh | null;
  boss: BossRig | null;
  /** Water, mist and anything else that moves with the clock. */
  tickers: { setTime(time: number, animated?: boolean): void }[];
  pads: Vector3[];
  /** `t` runs from 0 to the number of hops; each whole step is one pad further. */
  hop: { fromIndex: number; toIndex: number; t: number; delay: number } | null;
  /** The path's shader: its walked part follows Ge-chan during a hop. */
  path: ShaderMaterial | null;
  /** Lanterns lighting up now: the stops just done, and the boss arena once cleared. */
  ignitions: Ignition[];
  ready: boolean;
  /** The trail's laid-out width this was built for. */
  width: number;
};

/**
 * One lantern (or the arena's four) lighting up. A stop's lantern lights as
 * Ge-chan leaves its pad (`leg`, the hop's leg from that pad); the arena's
 * after `delay` seconds. `progress` runs 0 to 1.
 */
export type Ignition = {
  leg: number | null;
  delay: number;
  progress: number;
  papers: { material: MeshToonMaterial; color: Color; glow: number }[];
  halos: { mesh: Mesh; material: ShaderMaterial; scale: number }[];
};

const unlitColor = new Color(UNLIT_PAPER);

/** Sets a lantern's light for its ignition's progress: dark, a flare past full, then lit. */
export function applyIgnition(ignition: Ignition) {
  const p = ignition.progress;
  const on = 1 - Math.pow(1 - p, 3);
  const flare = 1 + 0.7 * Math.sin(Math.PI * p);
  for (const paper of ignition.papers) {
    paper.material.color.copy(unlitColor).lerp(paper.color, on);
    paper.material.emissiveIntensity = paper.glow * on * flare;
  }
  for (const halo of ignition.halos) {
    halo.material.uniforms.uStrength.value = 0.9 * on * flare;
    halo.mesh.scale.setScalar(halo.scale * (0.7 + 0.3 * on) * (1 + 0.25 * Math.sin(Math.PI * p)));
  }
}

export function createDiorama(renderer: WebGLRenderer, canvas: HTMLCanvasElement, onChange: () => void): DioramaLayer {
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, -20000, 20000);
  const target = new WebGLRenderTarget(2, 2, { samples: 4, colorSpace: SRGBColorSpace });
  const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new PlaneGeometry(2, 2);
  const compositeUniforms = {
    uScene: { value: target.texture },
    uCrop: { value: [0, 0, 0, 0] as number[] },
    uRes: { value: [1, 1] as number[] },
    uAlpha: { value: 0 },
  };
  const composite = new ShaderMaterial({
    vertexShader: UV_VERTEX,
    fragmentShader: COMPOSITE_FRAGMENT,
    uniforms: compositeUniforms,
    transparent: true,
    blending: NormalBlending,
    depthTest: false,
    depthWrite: false,
  });
  const compositeScene = new Scene();
  compositeScene.add(new Mesh(quad, composite));
  const cache = createStillCache(renderer, scene);
  /** The trail moved since the last draw (it is scrolling), so a cached picture would be stale at once. */
  let shifted = true;

  let width = 1;
  let height = 1;
  let motion = true;
  let alpha = 0;
  let built: Built | null = null;
  let building: string | null = null;
  let leaving: Built | null = null;
  let disposed = false;
  let lastCrop = "";
  let lastOrigin = "";

  const teardown = (old: Built) => {
    scene.remove(old.root);
    cache.invalidate();
    for (const item of old.disposables) item.dispose();
    if (old.spec.element.dataset.diorama) delete old.spec.element.dataset.diorama;
  };

  const lightsFor = (kit: RegionKit) => {
    const group = new Group();
    group.add(new HemisphereLight(new Color(kit.light.sky), new Color(kit.light.ground), 1.15));
    const sun = new DirectionalLight(new Color(kit.light.sun), 2.3);
    sun.position.set(-3, 6, 5);
    group.add(sun);
    return group;
  };

  /** Lays out the region for the current width and layout. */
  const build = async (spec: DioramaSpec, signature: string) => {
    const kit = regionKits[spec.planetId];
    if (!kit) return;
    building = signature;
    let loaded: [GLTF, GeChanPuppetAssets, GLTF];
    try {
      loaded = await Promise.all([loadModel(kit.kit), loadGeChanPuppet(kit.mascot), loadModel(kit.boss)]);
    } catch {
      if (building === signature) building = null;
      // The trail goes flat and nothing asks for the models again this session.
      markDioramaFailed(spec.planetId);
      return;
    }
    // A newer build took over: leave its token alone.
    if (disposed || building !== signature) return;
    building = null;
    // The trail left (or came back as a new spec) while the models loaded;
    // measure() starts a build for whatever spec is current.
    if (currentDiorama() !== spec) return;
    const [kitModel, mascotAssets, bossModel] = loaded;
    const desktop = window.matchMedia(DESKTOP_QUERY).matches;
    const layout = desktop ? spec.desktop : spec.phone;
    // The laid-out width: a box measured on screen also carries CSS transforms.
    const widthPx = parseFloat(getComputedStyle(spec.element).width) || spec.element.offsetWidth;
    const points: Placed[] = layout.points.map((point) => ({ x: (point.x / 100) * widthPx, y: point.y }));
    const disposables: { dispose(): void }[] = [];
    const root = new Group();
    root.rotation.x = PITCH;
    root.scale.setScalar(K);
    root.add(lightsFor(kit));

    // A planet's landing: the country in its sea instead of a meadow.
    const mapShapes = spec.map ? (desktop ? spec.map.desktop : spec.map.phone) : null;
    const toPx = (point: { x: number; y: number }) => ({ x: (point.x / 100) * widthPx, y: point.y });
    const tickers: Built["tickers"] = [];
    let country: Country | null = null;
    if (spec.map && mapShapes) {
      country = buildCountry(
        kit,
        { provinces: mapShapes.provinces.map((outline) => outline.map(toPx)), coast: mapShapes.coast.map(toPx) },
        spec.map.states,
        { K, SIN, COS, width: widthPx, height: layout.height },
      );
      root.add(country.group);
      disposables.push(country);
      tickers.push(country);
    }

    // Ground: a field wide and deep enough to reach past every edge of the trail.
    const x0 = -260 / K;
    const x1 = (widthPx + 260) / K;
    const z0 = groundAt(0, -320).z;
    const z1 = groundAt(0, layout.height + 420).z;
    const groundGeometry = new PlaneGeometry(x1 - x0, z1 - z0);
    const groundMaterial = new ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vXZ;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vXZ = vec2(position.x, -position.y) + vec2(${((x0 + x1) / 2).toFixed(3)}, ${((z0 + z1) / 2).toFixed(3)});
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: MEADOW_FRAGMENT,
      uniforms: meadowUniforms(kit),
    });
    const ground = new Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    if (!country) root.add(ground);
    disposables.push(groundGeometry, groundMaterial);

    // Pads, in ground units, with their tops under the links.
    const bossIndex = spec.stops.findIndex((stop) => stop.kind === "boss");
    const pads = points.map((point, index) =>
      index === bossIndex ? groundAt(point.x, point.y, BOSS_PAD_TOP + BOSS_BODY) : groundAt(point.x, point.y, PAD_TOP),
    );

    // She hops over from where she stood last time, once. A rebuild for a new
    // width or layout carries a hop already under way onto the new pads. The
    // stops she hops from light their lanterns as she leaves them.
    const anchor = Math.min(Math.max(0, spec.anchor), pads.length - 1);
    const carried = built && built.spec.regionKey === spec.regionKey && built.hop?.toIndex === anchor ? built.hop : null;
    let previous: number | null = carried ? carried.fromIndex : null;
    if (!carried) {
      const memoryKey = `express-diorama-anchor:${spec.regionKey}`;
      try {
        const stored = window.localStorage.getItem(memoryKey);
        previous = stored === null ? null : Number.parseInt(stored, 10);
        window.localStorage.setItem(memoryKey, String(anchor));
      } catch {
        previous = null;
      }
    }
    // On a map the province to continue can jump anywhere: only a step or two hops.
    const hopOk = !spec.map || (previous !== null && anchor - previous <= 2);
    const hopPlan: Built["hop"] =
      motion && hopOk && previous !== null && Number.isFinite(previous) && previous < anchor && previous >= 0 && anchor !== bossIndex && pads[previous]
        ? { fromIndex: previous, toIndex: anchor, t: carried?.t ?? 0, delay: carried?.delay ?? 0.45 }
        : null;
    // The boss arena's lanterns light once, the first time the cleared region shows.
    let arenaFresh = false;
    try {
      const clearedKey = `express-diorama-cleared:${spec.regionKey}`;
      arenaFresh = Boolean(spec.cleared) && window.localStorage.getItem(clearedKey) !== "1";
      window.localStorage.setItem(clearedKey, spec.cleared ? "1" : "0");
    } catch {
      arenaFresh = false;
    }
    const ignitions: Ignition[] = [];

    // The path from the first stop up to the boss's steps.
    let pathMaterial: ShaderMaterial | null = null;
    const pathPoints = pads.map((pad, index) => (index === bossIndex ? pad.clone().add(new Vector3(0, 0, 1.25)) : pad.clone()));
    if (pathPoints.length >= 2) {
      const curve = new CatmullRomCurve3(pathPoints.map((p) => new Vector3(p.x, 0.012, p.z)), false, "catmullrom", 0.5);
      const samples = (pathPoints.length - 1) * 24;
      // A country's roads are narrower than a region's path.
      const halfWidth = country ? 0.15 : 0.23;
      const positions = new Float32Array((samples + 1) * 2 * 3);
      const progress = new Float32Array((samples + 1) * 2);
      const sides = new Float32Array((samples + 1) * 2);
      const lit = new Float32Array((samples + 1) * 2);
      const litStates = spec.map?.states;
      const indices: number[] = [];
      for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const at = curve.getPoint(t);
        const tangent = curve.getTangent(t);
        const nx = -tangent.z;
        const nz = tangent.x;
        const length = Math.hypot(nx, nz) || 1;
        for (let s = 0; s < 2; s++) {
          const side = s === 0 ? -1 : 1;
          const k = (i * 2 + s) * 3;
          positions[k] = at.x + (nx / length) * halfWidth * side;
          positions[k + 1] = 0.012;
          positions[k + 2] = at.z + (nz / length) * halfWidth * side;
          progress[i * 2 + s] = t * (pathPoints.length - 1);
          sides[i * 2 + s] = side;
          const segment = Math.min(pathPoints.length - 2, Math.floor(t * (pathPoints.length - 1)));
          lit[i * 2 + s] = litStates?.[segment] === "lit" ? 1 : 0;
        }
        if (i < samples) {
          const a = i * 2;
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const pathGeometry = new BufferGeometry();
      pathGeometry.setAttribute("position", new BufferAttribute(positions, 3));
      pathGeometry.setAttribute("aProg", new BufferAttribute(progress, 1));
      pathGeometry.setAttribute("aSide", new BufferAttribute(sides, 1));
      pathGeometry.setAttribute("aLit", new BufferAttribute(lit, 1));
      pathGeometry.setIndex(indices);
      pathMaterial = new ShaderMaterial({
        vertexShader: PATH_VERTEX,
        fragmentShader: PATH_FRAGMENT,
        uniforms: {
          uDirt: { value: new Color(kit.ground.dirt) },
          uWalked: { value: new Color(kit.ground.walked) },
          uReached: { value: country ? -1 : hopPlan ? hopPlan.fromIndex + hopPlan.t : spec.cleared ? pathPoints.length : spec.anchor },
        },
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      root.add(new Mesh(pathGeometry, pathMaterial));
      disposables.push(pathGeometry, pathMaterial);
    }

    // State colours on each pad's top, and its lantern lit once the stop is done.
    const tops: Record<string, MeshToonMaterial> = {};
    const topFor = (base: MeshToonMaterial, key: string, hex: string, glow = 0) => {
      if (!tops[key]) {
        const material = base.clone();
        material.color = new Color(hex);
        material.emissive = new Color(hex);
        material.emissiveIntensity = glow;
        tops[key] = material;
        disposables.push(material);
      }
      return tops[key];
    };
    const padSource = kitModel.scene.getObjectByName("stage_pad");
    const postSource = kitModel.scene.getObjectByName("lantern_post");
    const glowGeometry = new PlaneGeometry(1, 1);
    disposables.push(glowGeometry);
    const glowMaterial = new ShaderMaterial({
      vertexShader: UV_VERTEX,
      fragmentShader: GLOW_FRAGMENT,
      uniforms: { uColor: { value: new Color("#ffb35c") }, uStrength: { value: 0.9 } },
      transparent: true,
      ...GLOW_BLENDING,
      depthWrite: false,
    });
    disposables.push(glowMaterial);
    let unlitPaper: MeshToonMaterial | null = null;
    /** Puts out every lantern under `object`. */
    const unlightPapers = (object: Object3D) =>
      object.traverse((child) => {
        const mesh = child as Mesh;
        if (!mesh.isMesh) return;
        const material = mesh.material as MeshToonMaterial;
        if (material.name !== "lantern_paper") return;
        if (!unlitPaper) {
          unlitPaper = material.clone();
          unlitPaper.emissiveIntensity = 0;
          unlitPaper.color = unlitColor.clone();
          disposables.push(unlitPaper);
        }
        mesh.material = unlitPaper;
      });
    /** Gives the lanterns under `object` their own paper, so `ignition` can light them. */
    const ownPapers = (object: Object3D, ignition: Ignition) => {
      const owned = new Map<Material, MeshToonMaterial>();
      object.traverse((child) => {
        const mesh = child as Mesh;
        if (!mesh.isMesh) return;
        const material = mesh.material as MeshToonMaterial;
        if (material.name !== "lantern_paper") return;
        let own = owned.get(material);
        if (!own) {
          own = material.clone();
          owned.set(material, own);
          disposables.push(own);
          ignition.papers.push({ material: own, color: material.color.clone(), glow: material.emissiveIntensity });
        }
        mesh.material = own;
      });
    };
    spec.stops.forEach((stop, index) => {
      if (stop.kind === "boss" || !padSource) return;
      const pad = padSource.clone();
      const at = pads[index];
      pad.position.set(at.x, 0, at.z);
      const color =
        stop.state === "next" ? "#ffd27a" : stop.state === "done" ? "#6cc497" : stop.kind === "duel" ? "#9b7bc4" : "#8a93ad";
      pad.traverse((object) => {
        const mesh = object as Mesh;
        if (!mesh.isMesh) return;
        const material = mesh.material as MeshToonMaterial;
        if (material.name === "kit_stone_light") mesh.material = topFor(material, `top-${color}`, color, stop.state === "next" ? 0.35 : 0.08);
        if (material.name === "kit_gold" && stop.state === "next") mesh.material = topFor(material, "ring-next", "#ffd27a", 0.9);
      });
      root.add(pad);
      if (!postSource) return;
      const post = postSource.clone();
      const side = (desktop ? stop.label.desktop : stop.label.phone) === "left" ? 1 : -1;
      post.scale.setScalar(0.55);
      post.position.set(at.x + side * 0.82, 0, at.z - 0.15);
      post.rotation.y = side > 0 ? Math.PI : 0;
      const lit = stop.state === "done";
      // Done on this visit: it lights as Ge-chan hops off this pad.
      const igniting = lit && hopPlan !== null && index >= hopPlan.fromIndex && index < hopPlan.toIndex;
      const ignition: Ignition | null = igniting ? { leg: index - hopPlan.fromIndex, delay: 0, progress: 0, papers: [], halos: [] } : null;
      if (!lit) unlightPapers(post);
      else if (ignition) ownPapers(post, ignition);
      if (lit) {
        // A halo around the lit lantern, facing the camera.
        const material = ignition ? glowMaterial.clone() : glowMaterial;
        if (ignition) disposables.push(material);
        const glow = new Mesh(glowGeometry, material);
        glow.scale.setScalar(0.9);
        // The lantern hangs from the post's arm, which reaches toward the pad.
        glow.position.set(at.x + side * 0.82 - side * 0.22, 0.86, at.z - 0.15);
        glow.rotation.x = -PITCH;
        root.add(glow);
        if (ignition) ignition.halos.push({ mesh: glow, material, scale: 0.9 });
      }
      if (ignition) {
        applyIgnition(ignition);
        ignitions.push(ignition);
      }
      root.add(post);
    });

    // The boss on its platform at the top of the climb: fierce while the
    // region stands, redeemed once beaten (upright, smiling, its core calm and
    // its rope arms lowered in welcome).
    let boss: BossRig | null = null;
    const bossStop = spec.stops[bossIndex];
    const defeated = bossStop?.state === "defeated";
    if (bossIndex >= 0) {
      const at = pads[bossIndex];
      const platform = kitModel.scene.getObjectByName("stage_pad_boss")?.clone();
      if (platform) {
        platform.scale.setScalar(BOSS_PAD_SCALE);
        platform.position.set(at.x, 0, at.z);
        root.add(platform);
        // Its four lanterns stay dark until the region is cleared, and light
        // up the first time the cleared region shows.
        if (!spec.cleared) unlightPapers(platform);
        else {
          const ignition: Ignition | null = arenaFresh && motion ? { leg: null, delay: ARENA_IGNITE_DELAY, progress: 0, papers: [], halos: [] } : null;
          if (ignition) ownPapers(platform, ignition);
          for (const degrees of [-35, 35, 145, 215]) {
            // The arena's lanterns (scripts/art/build_lantern_haven_kit.py), Blender's z-up turned y-up.
            const a = (degrees * Math.PI) / 180;
            const material = ignition ? glowMaterial.clone() : glowMaterial;
            if (ignition) disposables.push(material);
            const glow = new Mesh(glowGeometry, material);
            glow.scale.setScalar(0.6);
            glow.position.set(at.x + 1.054 * Math.cos(a) * BOSS_PAD_SCALE, 1.48 * BOSS_PAD_SCALE, at.z - 1.054 * Math.sin(a) * BOSS_PAD_SCALE);
            glow.rotation.x = -PITCH;
            root.add(glow);
            if (ignition) ignition.halos.push({ mesh: glow, material, scale: 0.6 });
          }
          if (ignition) {
            applyIgnition(ignition);
            ignitions.push(ignition);
          }
        }
      }
      const model = bossModel.scene.clone();
      model.scale.setScalar(BOSS_SCALE);
      model.position.set(at.x, BOSS_PAD_TOP + 0.05, at.z);
      boss = rigBoss(model, bossPose({ phase: "rest", total: 0, answered: 0, defeated }), disposables);
      // A thin warm rim rather than the cast's ink line (Neon, 2026-11-27).
      disposables.push(outline(model, 0.004, "#3a1618"));
      mergeBoss(boss, disposables);
      root.add(model);
    }

    // Ge-chan (2D layered anime-chibi puppet) standing upright on the 3D pad with a soft shadow under her.
    const mascotRest: GeChanExpression = spec.cleared
      ? { clip: "cheer", eyes: "eye-happy", mouth: "mouth-open", blink: false }
      : { clip: "idle", eyes: "eye-neutral", mouth: "mouth-smile", blink: true };
    const mascotPuppet = createGeChanPuppet(mascotAssets, mascotRest, disposables, { tint: "#fff7ec" });
    const mascotAnchor = new Group();
    // Counter-pitch the 2D puppet upright toward the orthographic camera so her illustration stays crisp.
    mascotAnchor.rotation.x = -PITCH;
    mascotAnchor.scale.setScalar(MASCOT_SCALE);
    mascotAnchor.add(mascotPuppet.root);
    const stand = anchor === bossIndex ? pads[anchor].clone().add(new Vector3(-1.1, 0, 0.9)) : pads[anchor].clone();
    const standHeight = anchor === bossIndex ? 0 : PAD_TOP;
    mascotAnchor.position.set(stand.x, standHeight, stand.z);
    root.add(mascotAnchor);
    const blobGeometry = new PlaneGeometry(1, 1);
    const blobMaterial = new ShaderMaterial({
      vertexShader: UV_VERTEX,
      fragmentShader: BLOB_FRAGMENT,
      uniforms: { uStrength: { value: 0.45 } },
      transparent: true,
      depthWrite: false,
    });
    const shadow = new Mesh(blobGeometry, blobMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.setScalar(0.85);
    shadow.position.set(stand.x, standHeight + 0.005, stand.z);
    root.add(shadow);
    disposables.push(blobGeometry, blobMaterial);

    // Scenery, seeded per region, kept off the path, the links and the plaques.
    const random = seeded(`${spec.regionKey}:${desktop ? "d" : "p"}`);
    const keep = country ? mapKeepOut(points, spec.stops, desktop) : keepOut(points, spec.stops, desktop);
    // The boss's link sits at its face: its plaza and steps reach well below that on screen.
    const bossPoint = points[spec.stops.findIndex((stop) => stop.kind === "boss")];
    if (bossPoint) {
      const below = (BOSS_PAD_TOP + BOSS_BODY) * K * COS + 60;
      keep.push({ x0: bossPoint.x - 110, y0: bossPoint.y - 150, x1: bossPoint.x + 110, y1: bossPoint.y + below });
    }
    const pathSamples: Placed[] = [];
    for (let i = 0; i + 1 < points.length; i++) {
      for (let s = 0; s < 12; s++) {
        const t = s / 12;
        pathSamples.push({ x: points[i].x + (points[i + 1].x - points[i].x) * t, y: points[i].y + (points[i + 1].y - points[i].y) * t });
      }
    }
    const placed: { x: number; y: number; r: number }[] = [];
    const shadowSpots: { x: number; z: number; r: number }[] = [];
    /** True when a footprint (trail px) of `radiusPx` rising `rise` px stays clear of links, plaques, the path and other scenery. */
    const fits = (x: number, y: number, radiusPx: number, rise: number, spacing = 0.85) => {
      // Its footprint's far half, or everything it raises above it, whichever reaches higher on screen.
      const box = { x0: x - radiusPx, y0: y - Math.max(rise, radiusPx * SIN), x1: x + radiusPx, y1: y + radiusPx * SIN };
      if (keep.some((k) => box.x0 < k.x1 && box.x1 > k.x0 && box.y0 < k.y1 && box.y1 > k.y0)) return false;
      if (country && ![[x, y], [x - radiusPx, y], [x + radiusPx, y], [x, y - radiusPx * SIN], [x, y + radiusPx * SIN]].every(([px, py]) => country.isLand(px, py))) return false;
      if (pathSamples.some((p) => Math.hypot(p.x - x, (p.y - y) / SIN) < radiusPx + (country ? 14 : 34))) return false;
      return !placed.some((other) => Math.hypot(other.x - x, (other.y - y) / SIN) < (other.r + radiusPx) * spacing);
    };

    // Relief first: one pond and a scatter of low grassy mounds, so the ground is not one flat sheet.
    const moundMaterial = makeMoundMaterial();
    disposables.push(moundMaterial);
    let pond: ReturnType<typeof makePond> | null = null;
    for (let attempt = 0; attempt < 40 && !pond && !country; attempt++) {
      const radius = 1.05 + random() * 0.45;
      const depth = radius * (0.62 + random() * 0.12);
      const x = -20 + random() * (widthPx + 40);
      const y = random() * layout.height;
      if (!fits(x, y, radius * K * 1.3, 0, 1)) continue;
      const at = groundAt(x, y);
      const made = makePond(kit, radius, depth);
      made.group.position.set(at.x, 0, at.z);
      root.add(made.group);
      disposables.push(made);
      // A ring of stones along its shore.
      for (let i = 0; i < 7; i++) {
        const stone = kitModel.scene.getObjectByName(random() < 0.5 ? "rock_a" : "rock_b");
        if (!stone) break;
        const angle = (i / 7) * Math.PI * 2 + random() * 0.4;
        const rock = stone.clone();
        rock.position.set(at.x + Math.cos(angle) * radius * 1.02, 0, at.z + Math.sin(angle) * depth * 1.02);
        rock.scale.setScalar(0.3 + random() * 0.18);
        rock.rotation.y = random() * Math.PI * 2;
        root.add(rock);
      }
      placed.push({ x, y, r: radius * K * 1.1 });
      pond = made;
      tickers.push(made);
    }
    for (let gy = -160; gy < layout.height + 260 && !country; gy += (desktop ? 104 : 96) * 2.1) {
      for (let gx = -60; gx < widthPx + 80; gx += (desktop ? 120 : 92) * 2.2) {
        if (random() < 0.35) continue;
        const radius = country ? 0.45 + random() * 0.35 : 0.9 + random() * 0.6;
        const height = country ? 0.22 + random() * 0.16 : 0.38 + random() * 0.3;
        const x = gx + (random() - 0.5) * 90;
        const y = gy + (random() - 0.5) * 90;
        if (!fits(x, y, radius * K, height * K * COS, 0.9)) continue;
        const at = groundAt(x, y);
        const mound = makeMound(kit, radius, height, radius * (0.72 + random() * 0.35), random, moundMaterial);
        mound.mesh.position.x = at.x;
        mound.mesh.position.z = at.z;
        mound.mesh.rotation.y = random() * Math.PI;
        root.add(mound.mesh);
        disposables.push(mound);
        // Scenery may nestle at a mound's foot.
        placed.push({ x, y, r: radius * K * 0.7 });
        shadowSpots.push({ x: at.x, z: at.z, r: radius * 0.85 });
      }
    }

    // On a map, each capital has its town just behind its plaza.
    if (country) {
      const towns = ["house_a", "pavilion", "house_b"];
      points.forEach((point, index) => {
        const source = kitModel.scene.getObjectByName(towns[index % towns.length]);
        if (!source) return;
        const x = point.x + (index % 2 === 0 ? 14 : -14);
        const y = point.y - 44;
        if (country.provinceAt(x, y) !== index) return;
        const object = source.clone();
        const at = groundAt(x, y);
        object.position.set(at.x, 0, at.z);
        object.scale.setScalar(0.42);
        object.rotation.y = (index % 2 === 0 ? -1 : 1) * 0.3;
        root.add(object);
        placed.push({ x, y, r: 0.6 * K * 0.84 });
        shadowSpots.push({ x: at.x, z: at.z, r: 0.5 });
      });

      // Then each province's own countryside: a low mound and a few trees, bushes and rocks, a little smaller than a region's.
      const rural = PROPS.filter((prop) => ["willow", "pine", "bush", "rock_a", "rock_b"].includes(prop.name));
      const ruralTotal = rural.reduce((sum, prop) => sum + prop.weight, 0);
      const pickRural = () => {
        let roll = random() * ruralTotal;
        for (const prop of rural) {
          roll -= prop.weight;
          if (roll <= 0) return prop;
        }
        return rural[0];
      };
      const shrink = 0.78;
      (mapShapes?.provinces ?? []).forEach((outline, index) => {
        const xs = outline.map((p) => toPx(p).x);
        const ys = outline.map((p) => p.y);
        const bx0 = Math.min(...xs);
        const bx1 = Math.max(...xs);
        const by0 = Math.min(...ys);
        const by1 = Math.max(...ys);
        const sample = () => ({ x: bx0 + random() * (bx1 - bx0), y: by0 + random() * (by1 - by0) });
        for (let attempt = 0; attempt < 10; attempt++) {
          const { x, y } = sample();
          const radius = 0.42 + random() * 0.3;
          const height = 0.2 + random() * 0.14;
          if (country.provinceAt(x, y) !== index || !fits(x, y, radius * K, height * K * COS, 0.9)) continue;
          const at = groundAt(x, y);
          const mound = makeMound(kit, radius, height, radius * (0.72 + random() * 0.35), random, moundMaterial);
          mound.mesh.position.x = at.x;
          mound.mesh.position.z = at.z;
          mound.mesh.rotation.y = random() * Math.PI;
          root.add(mound.mesh);
          disposables.push(mound);
          placed.push({ x, y, r: radius * K * 0.7 });
          shadowSpots.push({ x: at.x, z: at.z, r: radius * 0.85 });
          break;
        }
        const want = desktop ? 6 : 3;
        let count = 0;
        for (let attempt = 0; attempt < 40 && count < want; attempt++) {
          const { x, y } = sample();
          const prop = pickRural();
          const radiusPx = prop.radius * K * shrink;
          if (country.provinceAt(x, y) !== index || !fits(x, y, radiusPx, prop.height * K * COS * shrink)) continue;
          const source = kitModel.scene.getObjectByName(prop.name);
          if (!source) continue;
          const object = source.clone();
          const at = groundAt(x, y);
          object.position.set(at.x, 0, at.z);
          const size = (0.88 + random() * 0.24) * shrink;
          object.scale.setScalar(prop.scale * size);
          object.rotation.y = (random() - 0.5) * 2 * prop.turn;
          root.add(object);
          placed.push({ x, y, r: radiusPx });
          shadowSpots.push({ x: at.x, z: at.z, r: prop.radius * size * 0.8 });
          count++;
        }
      });
    }

    const total = PROPS.reduce((sum, prop) => sum + prop.weight, 0);
    const pick = () => {
      let roll = random() * total;
      for (const prop of PROPS) {
        roll -= prop.weight;
        if (roll <= 0) return prop;
      }
      return PROPS[0];
    };
    const stepX = desktop ? 120 : 92;
    const stepY = desktop ? 104 : 96;
    for (let gy = -140; gy < layout.height + 240 && !country; gy += stepY) {
      for (let gx = -40; gx < widthPx + 60; gx += stepX) {
        if (random() < 0.18) continue;
        const prop = pick();
        const x = gx + (random() - 0.5) * stepX * 0.8;
        const y = gy + (random() - 0.5) * stepY * 0.8;
        const radiusPx = prop.radius * K;
        // The prop's silhouette on screen: its footprint plus everything it raises above it.
        if (!fits(x, y, radiusPx, prop.height * K * COS)) continue;
        const source = kitModel.scene.getObjectByName(prop.name);
        if (!source) continue;
        const object = source.clone();
        const at = groundAt(x, y);
        object.position.set(at.x, 0, at.z);
        const size = 0.88 + random() * 0.24;
        object.scale.setScalar(prop.scale * size);
        object.rotation.y = (random() - 0.5) * 2 * prop.turn;
        root.add(object);
        placed.push({ x, y, r: radiusPx });
        shadowSpots.push({ x: at.x, z: at.z, r: prop.radius * size * 0.8 });
      }
    }
    // Standing tufts and blooms in whatever ground is left clear.
    if (!country) {
      const spots: { x: number; z: number; size: number }[] = [];
      for (let gy = -120; gy < layout.height + 220; gy += 34) {
        for (let gx = -40; gx < widthPx + 60; gx += 38) {
          const x = gx + (random() - 0.5) * 34;
          const y = gy + (random() - 0.5) * 30;
          if (random() < 0.45 || !fits(x, y, 7, 8, 0.8)) continue;
          const at = groundAt(x, y);
          spots.push({ x: at.x, z: at.z, size: 0.75 + random() * 0.6 });
        }
      }
      const tufts = makeTufts(kit, spots, random);
      root.add(tufts.group);
      disposables.push(tufts);
    }
    const shadows = contactShadows(shadowSpots);
    root.add(shadows.mesh);
    disposables.push(shadows);

    // Everything placed and still from here on is drawn in one call per material.
    const moving = new Set<Object3D>([mascotAnchor, shadow]);
    if (boss) moving.add(boss.root);
    if (country) moving.add(country.group);
    if (pond) moving.add(pond.group);
    for (const ignition of ignitions) for (const halo of ignition.halos) moving.add(halo.mesh);
    mergeStatic(root, moving, disposables);
    // Ignition halos only change while a frame is drawn directly, so the cache holds them.
    cache.separate(root, [mascotAnchor, shadow, ...(boss ? [boss.root] : []), ...(pond ? [pond.group] : []), ...(country?.mist ?? [])], country ? [country.sea] : []);

    const next: Built = {
      signature,
      spec,
      root,
      disposables,
      mascotAnchor,
      mascotPuppet,
      mascotRest,
      shadow,
      boss,
      tickers,
      pads,
      hop: hopPlan,
      path: country ? null : pathMaterial,
      ignitions,
      ready: true,
      width: widthPx,
    };

    if (hopPlan && previous !== null) {
      if (!carried?.t) {
        mascotAnchor.position.set(pads[previous].x, PAD_TOP, pads[previous].z);
        shadow.position.set(pads[previous].x, PAD_TOP + 0.005, pads[previous].z);
      }
    }

    if (built) teardown(built);
    built = next;
    // The newly constructed group starts at (0, 0, 0); clear cached geometry so
    // the next measure() always positions it against the scroller.
    lastOrigin = "";
    lastCrop = "";
    scene.add(root);
    spec.element.dataset.diorama = "ready";
    onChange();
  };

  const signatureOf = (spec: DioramaSpec) => {
    const desktop = window.matchMedia(DESKTOP_QUERY).matches;
    // Not the box on screen: content arriving under a CSS scale would rebuild the region at every step.
    const widthPx = spec.element.offsetWidth;
    const height = desktop ? spec.desktop.height : spec.phone.height;
    return [spec.planetId, spec.regionKey, desktop ? "d" : "p", widthPx, height, spec.anchor, spec.cleared, spec.stops.map((stop) => `${stop.kind}:${stop.state}`).join(",")].join("|");
  };

  return {
    measure() {
      const spec = currentDiorama();
      let changed = false;
      if (!spec || !regionKits[spec.planetId] || dioramaFailed(spec.planetId) || paintedPlanet(spec.planetId)) {
        if (built) {
          leaving = built;
          built = null;
          changed = true;
        }
        return changed;
      }
      const signature = signatureOf(spec);
      if ((!built || built.signature !== signature || built.spec !== spec) && building !== signature) {
        if (built && built.signature === signature) built.spec = spec;
        else void build(spec, signature);
      }
      if (!built) return changed;
      const canvasRect = canvas.getBoundingClientRect();
      const box = spec.element.getBoundingClientRect();
      const crop = spec.scroller.getBoundingClientRect();
      // While a CSS transform scales the trail, the region built for its laid-out width scales with it.
      const grown = built.signature === signature ? box.width / built.width : 1;
      const scale = Math.abs(grown - 1) < 0.001 ? 1 : grown;
      const origin = `${(box.left - canvasRect.left).toFixed(1)},${(box.top - canvasRect.top).toFixed(1)},${scale.toFixed(3)}`;
      const cropKey = `${crop.left - canvasRect.left},${crop.top - canvasRect.top},${crop.right - canvasRect.left},${crop.bottom - canvasRect.top}`;
      if (origin !== lastOrigin || cropKey !== lastCrop) {
        shifted ||= origin !== lastOrigin;
        lastOrigin = origin;
        lastCrop = cropKey;
        built.root.position.set(box.left - canvasRect.left, -(box.top - canvasRect.top), 0);
        built.root.scale.setScalar(K * scale);
        compositeUniforms.uCrop.value = [crop.left - canvasRect.left, crop.top - canvasRect.top, crop.right - canvasRect.left, crop.bottom - canvasRect.top];
        changed = true;
      }
      return changed;
    },
    step(dt) {
      let moving = false;
      if (leaving) {
        alpha = motion ? Math.max(0, alpha - dt * 4) : 0;
        moving = true;
        if (alpha === 0) {
          teardown(leaving);
          leaving = null;
        }
        return moving;
      }
      if (!built) return false;
      if (alpha < 1) {
        alpha = motion ? Math.min(1, alpha + dt * 2.2) : 1;
        moving = true;
      }
      const hop = built.hop;
      if (hop && built.mascotAnchor && built.mascotPuppet && built.shadow) {
        if (!motion) {
          hop.t = 1;
          hop.delay = 0;
        }
        const hops = hop.toIndex - hop.fromIndex;
        if (hop.delay > 0) hop.delay -= dt;
        else {
          const before = Math.floor(hop.t);
          hop.t = Math.min(hops, hop.t + dt / HOP_SECONDS);
          const leg = Math.min(hops - 1, Math.floor(hop.t));
          if (hop.t === dt / HOP_SECONDS || Math.floor(hop.t) !== before) {
            if (hop.t < hops) {
              setGeChanPuppetExpression(built.mascotPuppet, {
                clip: "hop",
                eyes: "eye-neutral",
                mouth: "mouth-smile",
                blink: false,
              });
            }
          }
          const local = hop.t >= hops ? 1 : hop.t - leg;
          const from = built.pads[hop.fromIndex + leg];
          const to = built.pads[hop.fromIndex + leg + 1];
          const ease = local < 0.5 ? 2 * local * local : 1 - Math.pow(-2 * local + 2, 2) / 2;
          const x = from.x + (to.x - from.x) * ease;
          const z = from.z + (to.z - from.z) * ease;
          const arc = Math.sin(Math.PI * local);
          built.mascotAnchor.position.set(x, PAD_TOP + arc * 0.9, z);
          built.shadow.position.set(x, PAD_TOP + 0.005, z);
          built.shadow.scale.setScalar(0.85 * (1 - 0.35 * arc));
          // The walked path follows her feet.
          if (built.path) built.path.uniforms.uReached.value = hop.fromIndex + hop.t;
          if (hop.t >= hops) {
            built.hop = null;
            setGeChanPuppetExpression(built.mascotPuppet, built.mascotRest);
          }
        }
        moving = true;
      }
      for (const ignition of built.ignitions) {
        if (ignition.progress >= 1) continue;
        moving = true;
        if (!motion) ignition.progress = 1;
        else if (ignition.leg === null) {
          // The arena: after the region has faded in.
          if (ignition.delay > 0) {
            ignition.delay -= dt;
            continue;
          }
          ignition.progress = Math.min(1, ignition.progress + dt / IGNITE_SECONDS);
        } else {
          // A stop's lantern: as she takes off from its pad.
          const hopNow = built.hop;
          if (hopNow && (hopNow.delay > 0 || hopNow.t < ignition.leg)) continue;
          ignition.progress = Math.min(1, ignition.progress + dt / IGNITE_SECONDS);
        }
        applyIgnition(ignition);
      }
      return moving;
    },
    draw(time) {
      const current = built ?? leaving;
      if (!current) {
        cache.release();
        return;
      }
      // Scrolling, a hop, a lighting lantern and leaving all repaint the scenery.
      const resting = current === built && !leaving && !shifted && !current.hop && current.ignitions.every((ignition) => ignition.progress >= 1);
      shifted = false;
      if (current.boss) animateBoss(current.boss, time);
      for (const ticker of current.tickers) ticker.setTime(time, motion);
      if (current.mascotPuppet) {
        animateGeChanPuppet(current.mascotPuppet, time, { animated: motion, deterministic: false });
      }
      compositeUniforms.uAlpha.value = alpha;
      const clearColor = new Color();
      renderer.getClearColor(clearColor);
      const clearAlpha = renderer.getClearAlpha();
      const autoClear = renderer.autoClear;
      renderer.setClearColor(0x000000, 0);
      cache.render(camera, target, resting);
      renderer.setRenderTarget(null);
      renderer.setClearColor(clearColor, clearAlpha);
      renderer.autoClear = false;
      renderer.render(compositeScene, quadCamera);
      renderer.autoClear = autoClear;
    },
    settle() {
      if (leaving) {
        teardown(leaving);
        leaving = null;
      }
      if (!built) return;
      alpha = 1;
      if (built.hop && built.mascotAnchor && built.mascotPuppet && built.shadow) {
        const to = built.pads[built.hop.toIndex];
        built.mascotAnchor.position.set(to.x, PAD_TOP, to.z);
        built.shadow.position.set(to.x, PAD_TOP + 0.005, to.z);
        built.shadow.scale.setScalar(0.85);
        built.hop = null;
        setGeChanPuppetExpression(built.mascotPuppet, built.mascotRest, { instant: true, time: 0 });
      }
      if (built.path) built.path.uniforms.uReached.value = built.spec.cleared ? built.pads.length : built.spec.anchor;
      for (const ignition of built.ignitions) {
        ignition.progress = 1;
        applyIgnition(ignition);
      }
      if (!motion && built.mascotPuppet) {
        animateGeChanPuppet(built.mascotPuppet, 0, { animated: false, deterministic: true });
      }
      cache.invalidate();
    },
    setMotion(allowed) {
      motion = allowed;
    },
    resize(w, h, dpr) {
      width = w;
      height = h;
      camera.left = 0;
      camera.right = width;
      camera.top = 0;
      camera.bottom = -height;
      camera.updateProjectionMatrix();
      const pixels = { w: Math.max(2, Math.round(w * dpr)), h: Math.max(2, Math.round(h * dpr)) };
      target.setSize(pixels.w, pixels.h);
      cache.resize(pixels.w, pixels.h);
      compositeUniforms.uRes.value = [w, h];
      lastOrigin = "";
    },
    restore() {
      cache.invalidate();
    },
    active() {
      const asked = currentDiorama();
      return Boolean(built || leaving || (asked && !paintedPlanet(asked.planetId)));
    },
    dispose() {
      disposed = true;
      if (built) teardown(built);
      if (leaving) teardown(leaving);
      cache.dispose();
      target.dispose();
      composite.dispose();
      quad.dispose();
    },
  };
}
