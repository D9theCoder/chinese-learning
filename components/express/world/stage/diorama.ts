import {
  AdditiveBlending,
  AnimationMixer,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DataTexture,
  DirectionalLight,
  Group,
  HemisphereLight,
  LoopOnce,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  NormalBlending,
  Object3D,
  OrthographicCamera,
  PlaneGeometry,
  RedFormat,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderTarget,
  type AnimationAction,
  type AnimationClip,
  type Material,
  type MeshStandardMaterial,
  type WebGLRenderer,
} from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { regionKits, type RegionKit } from "./biomes";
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
const DESKTOP_QUERY = "(min-width: 1024px)";

/** The ground point (world units) whose point `h` units up shows at trail pixel (x, y). */
const groundAt = (x: number, y: number, h = 0) => new Vector3(x / K, 0, (y / K + h * COS) / SIN);

/* ---- Models ---------------------------------------------------------------- */

const loader = new GLTFLoader();
const models = new Map<string, Promise<GLTF>>();
let toonRamp: DataTexture | null = null;

function loadModel(url: string) {
  let pending = models.get(url);
  if (!pending) {
    pending = loader.loadAsync(url).then((gltf) => {
      toonify(gltf.scene);
      return gltf;
    });
    pending.catch(() => models.delete(url));
    models.set(url, pending);
  }
  return pending;
}

/** Starts loading a planet's kit, mascot and boss before the learner reaches a region. */
export function prefetchDiorama(planetId: string) {
  const kit = regionKits[planetId];
  if (!kit) return;
  for (const url of [kit.kit, kit.mascot, kit.boss]) loadModel(url).catch(() => {});
}

/** Three soft bands of light, so the kit reads as painted rather than plastic. */
function ramp() {
  if (!toonRamp) {
    toonRamp = new DataTexture(new Uint8Array([96, 178, 255]), 3, 1, RedFormat);
    toonRamp.minFilter = NearestFilter;
    toonRamp.magFilter = NearestFilter;
    toonRamp.generateMipmaps = false;
    toonRamp.needsUpdate = true;
  }
  return toonRamp;
}

/**
 * A dark ink line around a character: each mesh drawn again, inflated along
 * its normals and showing only its back faces (works on skinned meshes too).
 */
function outline(root: Object3D, width: number, color = "#1f2a44") {
  const ink = new MeshBasicMaterial({ color: new Color(color), side: BackSide });
  ink.onBeforeCompile = (shader) => {
    shader.uniforms.uInk = { value: width };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uInk;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += normalize(normal) * uInk;");
  };
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.isMesh && !/face|blush|glow|ember/i.test(mesh.name + ((mesh.material as Material).name ?? ""))) meshes.push(mesh);
  });
  for (const mesh of meshes) {
    const shell = (mesh as Mesh & { isSkinnedMesh?: boolean }).isSkinnedMesh ? mesh.clone() : new Mesh(mesh.geometry, ink);
    shell.material = ink;
    shell.renderOrder = -1;
    if (shell !== mesh && !(mesh as Mesh & { isSkinnedMesh?: boolean }).isSkinnedMesh) {
      shell.position.copy(mesh.position);
      shell.quaternion.copy(mesh.quaternion);
      shell.scale.copy(mesh.scale);
    }
    mesh.parent?.add(shell);
  }
  return ink;
}

function toonify(root: Object3D) {
  const made = new Map<Material, MeshToonMaterial>();
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const swap = (material: Material) => {
      const existing = made.get(material);
      if (existing) return existing;
      const source = material as MeshStandardMaterial;
      const toon = new MeshToonMaterial({
        name: source.name,
        color: source.color?.clone() ?? new Color(1, 1, 1),
        map: source.map ?? null,
        emissive: source.emissive?.clone() ?? new Color(0, 0, 0),
        emissiveIntensity: source.emissiveIntensity ?? 1,
        transparent: source.transparent,
        opacity: source.opacity,
        alphaTest: source.alphaTest,
        side: source.side,
        depthWrite: source.depthWrite,
        gradientMap: ramp(),
      });
      made.set(material, toon);
      return toon;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
}

/* ---- Shaders --------------------------------------------------------------- */

const NOISE = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
float fbm2(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * noise2(p);
    p = p * 2.07 + 13.7;
    a *= 0.5;
  }
  return s;
}
`;

/** Grass in drifting patches of light and shade, with moss and a few flowers. */
const GROUND_FRAGMENT = /* glsl */ `
uniform vec3 uGrass;
uniform vec3 uShade;
uniform vec3 uMoss;
varying vec2 vXZ;
${NOISE}
void main() {
  vec2 p = vXZ;
  float patches = fbm2(p * 0.32 + 4.1);
  vec3 col = mix(uShade, uGrass, smoothstep(0.32, 0.68, patches));
  col = mix(col, uMoss, smoothstep(0.58, 0.82, fbm2(p * 0.9 + 9.3)) * 0.45);
  // Fine tufts of lighter and darker grass.
  col *= 0.94 + 0.12 * noise2(p * 7.0);
  // Scattered flowers: warm points that read as lantern-lit petals.
  vec2 cell = floor(p * 2.6);
  float seed = hash12(cell);
  vec2 local = fract(p * 2.6) - 0.5 - (vec2(hash12(cell + 7.0), hash12(cell + 3.0)) - 0.5) * 0.6;
  float flower = step(0.975, seed) * (1.0 - smoothstep(0.035, 0.06, length(local)));
  col = mix(col, vec3(1.0, 0.72, 0.45), flower * 0.75);
  gl_FragColor = vec4(col, 1.0);
}
`;

const PATH_VERTEX = /* glsl */ `
attribute float aProg;
attribute float aSide;
varying float vProg;
varying float vSide;
varying vec2 vXZ;
void main() {
  vProg = aProg;
  vSide = aSide;
  vXZ = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** The path: packed earth with stepping stones; walked ground warm, the way ahead dim. */
const PATH_FRAGMENT = /* glsl */ `
uniform vec3 uDirt;
uniform vec3 uWalked;
uniform float uReached;
varying float vProg;
varying float vSide;
varying vec2 vXZ;
${NOISE}
void main() {
  float edge = abs(vSide);
  float grain = fbm2(vXZ * 3.0);
  vec3 dirt = uDirt * (0.82 + 0.3 * grain);
  dirt *= mix(1.0, 0.6, smoothstep(0.55, 1.0, edge));
  // Flat stones set into the path.
  vec2 cell = vec2(vProg * 5.0, vSide * 1.2);
  vec2 f = fract(cell) - 0.5;
  float stone = 1.0 - smoothstep(0.28, 0.36, length(f * vec2(1.0, 1.6)));
  dirt = mix(dirt, dirt * 1.35 + 0.03, stone * 0.55 * (1.0 - smoothstep(0.5, 0.9, edge)));
  float walked = 1.0 - smoothstep(uReached - 0.04, uReached + 0.04, vProg);
  vec3 col = mix(dirt * 0.62, mix(dirt, uWalked, 0.5), walked);
  // A thread of gold dust down the middle of the walked way.
  col += uWalked * walked * (1.0 - smoothstep(0.0, 0.16, edge)) * 0.35;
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

const UV_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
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
  // The far ground dims into the dusk.
  float far = mix(0.72, 1.0, smoothstep(uCrop.y, uCrop.y + 220.0, px.y));
  gl_FragColor = vec4(c.rgb / max(c.a, 1e-4) * far, c.a * crop * uAlpha);
  #include <colorspace_fragment>
}
`;

/* ---- Layout ------------------------------------------------------------------ */

type Placed = { x: number; y: number };

/** A seeded random stream, so a region's scenery is the same on every visit. */
function seeded(text: string) {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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
  active(): boolean;
  dispose(): void;
};

type Built = {
  signature: string;
  spec: DioramaSpec;
  root: Group;
  disposables: { dispose(): void }[];
  mixer: AnimationMixer | null;
  actions: Partial<Record<"idle" | "hop" | "cheer", AnimationAction>>;
  mascot: Object3D | null;
  shadow: Mesh | null;
  boss: Object3D | null;
  bossBase: number;
  ember: MeshToonMaterial | null;
  defeated: boolean;
  pads: Vector3[];
  /** `t` runs from 0 to the number of hops; each whole step is one pad further. */
  hop: { fromIndex: number; toIndex: number; t: number; delay: number } | null;
  ready: boolean;
};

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
    old.mixer?.stopAllAction();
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
    let gltfs: [GLTF, GLTF, GLTF];
    try {
      gltfs = await Promise.all([loadModel(kit.kit), loadModel(kit.mascot), loadModel(kit.boss)]);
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
    const [kitModel, mascotModel, bossModel] = gltfs;
    const desktop = window.matchMedia(DESKTOP_QUERY).matches;
    const layout = desktop ? spec.desktop : spec.phone;
    const widthPx = spec.element.getBoundingClientRect().width;
    const points: Placed[] = layout.points.map((point) => ({ x: (point.x / 100) * widthPx, y: point.y }));
    const disposables: { dispose(): void }[] = [];
    const root = new Group();
    root.rotation.x = PITCH;
    root.scale.setScalar(K);
    root.add(lightsFor(kit));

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
      fragmentShader: GROUND_FRAGMENT,
      uniforms: {
        uGrass: { value: new Color(kit.ground.grass) },
        uShade: { value: new Color(kit.ground.shade) },
        uMoss: { value: new Color(kit.ground.moss) },
      },
    });
    const ground = new Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    root.add(ground);
    disposables.push(groundGeometry, groundMaterial);

    // Pads, in ground units, with their tops under the links.
    const bossIndex = spec.stops.findIndex((stop) => stop.kind === "boss");
    const pads = points.map((point, index) =>
      index === bossIndex ? groundAt(point.x, point.y, BOSS_PAD_TOP + BOSS_BODY) : groundAt(point.x, point.y, PAD_TOP),
    );

    // The path from the first stop up to the boss's steps.
    const pathPoints = pads.map((pad, index) => (index === bossIndex ? pad.clone().add(new Vector3(0, 0, 1.25)) : pad.clone()));
    if (pathPoints.length >= 2) {
      const curve = new CatmullRomCurve3(pathPoints.map((p) => new Vector3(p.x, 0.012, p.z)), false, "catmullrom", 0.5);
      const samples = (pathPoints.length - 1) * 24;
      const halfWidth = 0.23;
      const positions = new Float32Array((samples + 1) * 2 * 3);
      const progress = new Float32Array((samples + 1) * 2);
      const sides = new Float32Array((samples + 1) * 2);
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
      pathGeometry.setIndex(indices);
      const pathMaterial = new ShaderMaterial({
        vertexShader: PATH_VERTEX,
        fragmentShader: PATH_FRAGMENT,
        uniforms: {
          uDirt: { value: new Color(kit.ground.dirt) },
          uWalked: { value: new Color(kit.ground.walked) },
          uReached: { value: spec.cleared ? pathPoints.length : spec.anchor },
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
      blending: AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(glowMaterial);
    let unlitPaper: MeshToonMaterial | null = null;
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
      if (!lit) {
        post.traverse((object) => {
          const mesh = object as Mesh;
          if (!mesh.isMesh) return;
          const material = mesh.material as MeshToonMaterial;
          if (material.name !== "lantern_paper") return;
          if (!unlitPaper) {
            unlitPaper = material.clone();
            unlitPaper.emissiveIntensity = 0;
            unlitPaper.color = new Color("#7a6a55");
            disposables.push(unlitPaper);
          }
          mesh.material = unlitPaper;
        });
      } else {
        // A halo around the lit lantern, facing the camera.
        const glow = new Mesh(glowGeometry, glowMaterial);
        glow.scale.setScalar(0.9);
        // The lantern hangs from the post's arm, which reaches toward the pad.
        glow.position.set(at.x + side * 0.82 - side * 0.22, 0.86, at.z - 0.15);
        glow.rotation.x = -PITCH;
        root.add(glow);
      }
      root.add(post);
    });

    // The boss on its platform at the top of the climb.
    let boss: Object3D | null = null;
    let ember: MeshToonMaterial | null = null;
    let bossBase = 0;
    const bossStop = spec.stops[bossIndex];
    const defeated = bossStop?.state === "defeated";
    if (bossIndex >= 0) {
      const at = pads[bossIndex];
      const platform = kitModel.scene.getObjectByName("stage_pad_boss")?.clone();
      if (platform) {
        platform.scale.setScalar(BOSS_PAD_SCALE);
        platform.position.set(at.x, 0, at.z);
        root.add(platform);
      }
      boss = bossModel.scene.clone();
      boss.scale.setScalar(BOSS_SCALE);
      disposables.push(outline(boss, 0.012, "#2a1012"));
      bossBase = BOSS_PAD_TOP + 0.05;
      boss.position.set(at.x, bossBase, at.z);
      boss.traverse((object) => {
        const mesh = object as Mesh;
        if (!mesh.isMesh) return;
        const material = mesh.material as MeshToonMaterial;
        if (material.name === "ember") {
          ember = material.clone();
          if (defeated) ember.emissiveIntensity = 0.15;
          mesh.material = ember;
          disposables.push(ember);
        }
      });
      if (defeated) {
        boss.rotation.z = 0.42;
        boss.position.y = bossBase - 0.12;
      }
      root.add(boss);
    }

    // Ge-chan on the stop she is headed for, with a soft shadow under her.
    const anchor = Math.min(Math.max(0, spec.anchor), pads.length - 1);
    const mascot = cloneSkinned(mascotModel.scene);
    mascot.scale.setScalar(MASCOT_SCALE);
    disposables.push(outline(mascot, 0.012));
    const stand = anchor === bossIndex ? pads[anchor].clone().add(new Vector3(-1.1, 0, 0.9)) : pads[anchor].clone();
    const standHeight = anchor === bossIndex ? 0 : PAD_TOP;
    mascot.position.set(stand.x, standHeight, stand.z);
    const ahead = pads[Math.min(anchor + 1, pads.length - 1)];
    mascot.rotation.y = ahead && ahead !== pads[anchor] ? Math.max(-0.5, Math.min(0.5, (ahead.x - stand.x) * 0.25)) : 0;
    root.add(mascot);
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

    const mixer = new AnimationMixer(mascot);
    const clip = (name: string) => mascotModel.animations.find((candidate) => candidate.name === name);
    const actions: Built["actions"] = {};
    const idleClip = clip(spec.cleared ? "cheer" : "idle") ?? clip("idle");
    if (idleClip) actions.idle = mixer.clipAction(idleClip);
    const hopClip = clip("hop");
    if (hopClip) {
      // The hop carries Ge-chan forward itself; the stage moves her instead.
      const inPlace = hopClip.clone();
      inPlace.tracks = inPlace.tracks.filter((track) => !(track.name.endsWith(".position") && /root/i.test(track.name)));
      actions.hop = mixer.clipAction(inPlace as AnimationClip);
      actions.hop.setLoop(LoopOnce, 1);
      actions.hop.clampWhenFinished = true;
    }
    actions.idle?.play();
    if (!motion) mixer.setTime(0);

    // Scenery, seeded per region, kept off the path, the links and the plaques.
    const random = seeded(`${spec.regionKey}:${desktop ? "d" : "p"}`);
    const keep = keepOut(points, spec.stops, desktop);
    const pathSamples: Placed[] = [];
    for (let i = 0; i + 1 < points.length; i++) {
      for (let s = 0; s < 12; s++) {
        const t = s / 12;
        pathSamples.push({ x: points[i].x + (points[i + 1].x - points[i].x) * t, y: points[i].y + (points[i + 1].y - points[i].y) * t });
      }
    }
    const placed: { x: number; y: number; r: number }[] = [];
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
    for (let gy = -140; gy < layout.height + 240; gy += stepY) {
      for (let gx = -40; gx < widthPx + 60; gx += stepX) {
        if (random() < 0.18) continue;
        const prop = pick();
        const x = gx + (random() - 0.5) * stepX * 0.8;
        const y = gy + (random() - 0.5) * stepY * 0.8;
        const radiusPx = prop.radius * K;
        const rise = prop.height * K * COS;
        // The prop's silhouette on screen: its footprint plus everything it raises above it.
        const box = { x0: x - radiusPx, y0: y - rise, x1: x + radiusPx, y1: y + radiusPx * SIN };
        if (keep.some((k) => box.x0 < k.x1 && box.x1 > k.x0 && box.y0 < k.y1 && box.y1 > k.y0)) continue;
        if (pathSamples.some((p) => Math.hypot(p.x - x, (p.y - y) / SIN) < radiusPx + 34)) continue;
        if (placed.some((other) => Math.hypot(other.x - x, (other.y - y) / SIN) < (other.r + radiusPx) * 0.85)) continue;
        const source = kitModel.scene.getObjectByName(prop.name);
        if (!source) continue;
        const object = source.clone();
        const at = groundAt(x, y);
        object.position.set(at.x, 0, at.z);
        object.scale.setScalar(prop.scale * (0.88 + random() * 0.24));
        object.rotation.y = (random() - 0.5) * 2 * prop.turn;
        root.add(object);
        placed.push({ x, y, r: radiusPx });
      }
    }

    const next: Built = {
      signature,
      spec,
      root,
      disposables,
      mixer,
      actions,
      mascot,
      shadow,
      boss,
      bossBase,
      ember,
      defeated,
      pads,
      hop: null,
      ready: true,
    };

    // She hops over from where she stood last time, once. A rebuild for a new
    // width or layout carries a hop already under way onto the new pads.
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
    if (motion && previous !== null && Number.isFinite(previous) && previous < anchor && previous >= 0 && anchor !== bossIndex && pads[previous]) {
      next.hop = { fromIndex: previous, toIndex: anchor, t: carried?.t ?? 0, delay: carried?.delay ?? 0.45 };
      if (!carried?.t) {
        mascot.position.set(pads[previous].x, PAD_TOP, pads[previous].z);
        shadow.position.set(pads[previous].x, PAD_TOP + 0.005, pads[previous].z);
      }
    }

    if (built) teardown(built);
    built = next;
    scene.add(root);
    spec.element.dataset.diorama = "ready";
    onChange();
  };

  const signatureOf = (spec: DioramaSpec) => {
    const desktop = window.matchMedia(DESKTOP_QUERY).matches;
    const widthPx = Math.round(spec.element.getBoundingClientRect().width);
    return [spec.planetId, spec.regionKey, desktop ? "d" : "p", widthPx, spec.anchor, spec.cleared, spec.stops.map((stop) => `${stop.kind}:${stop.state}`).join(",")].join("|");
  };

  return {
    measure() {
      const spec = currentDiorama();
      let changed = false;
      if (!spec || !regionKits[spec.planetId] || dioramaFailed(spec.planetId)) {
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
      const origin = `${(box.left - canvasRect.left).toFixed(1)},${(box.top - canvasRect.top).toFixed(1)}`;
      const cropKey = `${crop.left - canvasRect.left},${crop.top - canvasRect.top},${crop.right - canvasRect.left},${crop.bottom - canvasRect.top}`;
      if (origin !== lastOrigin || cropKey !== lastCrop) {
        lastOrigin = origin;
        lastCrop = cropKey;
        built.root.position.set(box.left - canvasRect.left, -(box.top - canvasRect.top), 0);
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
      if (hop && built.mascot && built.shadow) {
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
              built.actions.idle?.fadeOut(0.1);
              built.actions.hop?.reset().fadeIn(0.08).play();
            }
          }
          const local = hop.t >= hops ? 1 : hop.t - leg;
          const from = built.pads[hop.fromIndex + leg];
          const to = built.pads[hop.fromIndex + leg + 1];
          const ease = local < 0.5 ? 2 * local * local : 1 - Math.pow(-2 * local + 2, 2) / 2;
          const x = from.x + (to.x - from.x) * ease;
          const z = from.z + (to.z - from.z) * ease;
          const arc = Math.sin(Math.PI * local);
          built.mascot.position.set(x, PAD_TOP + arc * 0.9, z);
          built.mascot.rotation.y = Math.atan2(to.x - from.x, to.z - from.z) * 0.35;
          built.shadow.position.set(x, PAD_TOP + 0.005, z);
          built.shadow.scale.setScalar(0.85 * (1 - 0.35 * arc));
          if (hop.t >= hops) {
            built.hop = null;
            built.mascot.rotation.y = 0;
            built.actions.hop?.fadeOut(0.2);
            built.actions.idle?.reset().fadeIn(0.2).play();
          }
        }
        moving = true;
      }
      if (motion) built.mixer?.update(dt);
      return moving;
    },
    draw(time) {
      const current = built ?? leaving;
      if (!current) return;
      if (current.boss && !current.defeated) {
        current.boss.position.y = current.bossBase + 0.06 + Math.sin(time * 1.6) * 0.06;
        current.boss.rotation.y = Math.sin(time * 0.7) * 0.12;
        if (current.ember) current.ember.emissiveIntensity = 1.4 + Math.sin(time * 3.1) * 0.45;
      }
      compositeUniforms.uAlpha.value = alpha;
      const clearColor = new Color();
      renderer.getClearColor(clearColor);
      const clearAlpha = renderer.getClearAlpha();
      const autoClear = renderer.autoClear;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);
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
      if (built.hop && built.mascot && built.shadow) {
        const to = built.pads[built.hop.toIndex];
        built.mascot.position.set(to.x, PAD_TOP, to.z);
        built.shadow.position.set(to.x, PAD_TOP + 0.005, to.z);
        built.shadow.scale.setScalar(0.85);
        built.hop = null;
        built.actions.hop?.stop();
        built.actions.idle?.reset().play();
      }
      if (!motion) built.mixer?.setTime(0);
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
      target.setSize(Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr)));
      compositeUniforms.uRes.value = [w, h];
      lastOrigin = "";
    },
    active() {
      return Boolean(built || leaving || currentDiorama());
    },
    dispose() {
      disposed = true;
      if (built) teardown(built);
      if (leaving) teardown(leaving);
      target.dispose();
      composite.dispose();
      quad.dispose();
    },
  };
}
