import {
  Color,
  CustomBlending,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshToonMaterial,
  NormalBlending,
  OneFactor,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type BufferGeometry,
  type Material,
  type Object3D,
  type WebGLRenderer,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { regionKits, type RegionKit } from "./biomes";
import { loadModel, NOISE, seeded, UV_VERTEX } from "./kit";

/**
 * A planet's lesson street (owner, 2026-11-26: "lessons and quizzes also sit
 * in the planet's environment, not a dark space void"). Levels, duels, the
 * boss and the arrival scene stand in a street of the planet's own town at
 * dusk, built from its kit: houses with lit windows down both sides, lanterns
 * on posts and strung overhead, willows and pines, a pavilion at the far end.
 * The camera stands at eye level with its horizon on the sky's own horizon
 * line, so the street runs out into the ridges and the low sun. The middle of
 * the frame, where the lesson sits, is the quiet lane and its far haze; the
 * houses, trees and bright lanterns frame the edges. Nothing in it moves, so
 * it is rendered once per planet and size into a texture and laid over the
 * live sky, fading in and out with the screens.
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

/** Grass verges, a worn dirt lane, warm pools under the lanterns, the far end lost in haze. */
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
void main() {
  vec2 xz = vWorld.xz;
  vec3 grass = mix(uShade, uGrass, smoothstep(0.3, 0.7, fbm2(xz * 0.45)));
  grass = mix(grass, uMoss, smoothstep(0.6, 0.78, fbm2(xz * 1.1 + 7.0)) * 0.7);
  float edge = uLane + (noise2(vec2(xz.y * 0.8, 3.0)) - 0.5) * 0.4;
  float lane = smoothstep(edge + 0.1, edge - 0.1, abs(xz.x));
  vec3 dirt = mix(uDirt * 0.72, uDirt, fbm2(xz * vec2(1.4, 0.45) + 3.0));
  // A worn middle where feet go, and the odd flat stone.
  dirt = mix(dirt, uDirt * 1.12, smoothstep(0.6, 0.1, abs(xz.x)) * 0.35);
  dirt = mix(dirt, uDirt * 0.6, step(0.84, noise2(xz * 2.6)) * 0.5);
  vec3 col = mix(grass, dirt, lane) * 0.6;
  for (int i = 0; i < 8; i++) {
    vec4 pool = uPools[i];
    vec2 d = xz - pool.xy;
    col += uLamp * pool.w * exp(-dot(d, d) / (pool.z * pool.z)) * 0.5;
  }
  col = mix(col, uHaze, smoothstep(uHazeRange.x, uHazeRange.y, vDepth));
  gl_FragColor = vec4(col, 1.0);
}
`;

/** A lantern's halo: premultiplied light, so it glows over the sky as well as over walls. */
const HALO_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float a = exp(-d * d * 4.5) * smoothstep(1.0, 0.75, d) * uStrength;
  gl_FragColor = vec4(uColor * a, a * 0.6);
}
`;

/** Lays the street over the sky in sRGB, faded in whole. */
const COMPOSITE_FRAGMENT = /* glsl */ `
uniform sampler2D uScene;
uniform float uAlpha;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uScene, vUv);
  gl_FragColor = vec4(c.rgb / max(c.a, 1e-4), min(c.a, 1.0) * uAlpha);
  #include <colorspace_fragment>
}
`;

type Built = {
  planetId: string;
  scene: Scene;
  camera: PerspectiveCamera;
  owned: { dispose(): void }[];
};

export type StreetLayer = {
  /** The planet whose street should show, or null to fade it away. */
  show(planetId: string | null): void;
  /** Advances the fade; true while it moves. */
  step(dt: number): boolean;
  draw(): void;
  /** Ends the fade at once (frozen clock, motion off). */
  settle(): void;
  setMotion(allowed: boolean): void;
  resize(width: number, height: number, dpr: number): void;
  /** Paints the street again after the WebGL context comes back. */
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

/** Centres of each separate lantern inside the meshes lit by lantern paper. */
function lanternsIn(root: Object3D) {
  const found: Vector3[] = [];
  const point = new Vector3();
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as Material[];
    if (!materials.some((material) => material.name === "lantern_paper")) return;
    const geometry = mesh.geometry as BufferGeometry;
    const position = geometry.getAttribute("position");
    const clusters: { sum: Vector3; count: number; at: Vector3 }[] = [];
    // A merged string of lanterns is one mesh: group its vertices into lanterns.
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      const near = clusters.find((cluster) => cluster.at.distanceToSquared(point) < 0.3 * 0.3);
      if (near) {
        near.sum.add(point);
        near.count++;
      } else {
        clusters.push({ sum: point.clone(), count: 1, at: point.clone() });
      }
    }
    for (const cluster of clusters) found.push(cluster.sum.divideScalar(cluster.count));
  });
  return found;
}

export function createStreet(renderer: WebGLRenderer, onChange: () => void): StreetLayer {
  const target = new WebGLRenderTarget(2, 2, { samples: 4, colorSpace: SRGBColorSpace });
  const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new PlaneGeometry(2, 2);
  const compositeUniforms = { uScene: { value: target.texture }, uAlpha: { value: 0 } };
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

  const layOut = (kit: RegionKit, kitModel: GLTF, camera: PerspectiveCamera) => {
    const scene = new Scene();
    const owned: { dispose(): void }[] = [];
    const look = kit.street;
    scene.fog = new Fog(new Color(look.haze), HAZE_NEAR, HAZE_FAR);
    scene.add(new HemisphereLight(new Color(look.sky), new Color(look.ground), 1.05));
    const sun = new DirectionalLight(new Color(look.sun), 1.7);
    sun.position.set(5, 7, -30);
    scene.add(sun);
    scene.add(sun.target);

    const random = seeded(`street:${kit.kit}`);
    const town = new Group();
    scene.add(town);
    const prop = (name: string, x: number, z: number, turn: number, scale = 1) => {
      const source = kitModel.scene.getObjectByName(name);
      if (!source) return null;
      const object = source.clone();
      object.position.set(x, 0, z);
      object.rotation.set(0, turn, 0);
      object.scale.setScalar(scale);
      town.add(object);
      return object;
    };

    // Houses down both sides, fronts to the lane, the odd one set back or
    // swapped for a willow leaning over the street.
    for (const side of [-1, 1] as const) {
      let z = side < 0 ? 7 : 5.6;
      while (z > -31) {
        const roll = random();
        if (roll < 0.16) {
          prop("willow", side * (FRONTAGE + 0.9), z - 1.2, random() * Math.PI * 2, 1.05);
          z -= 2.6;
          continue;
        }
        const name = roll < 0.58 ? "house_a" : "house_b";
        const depth = name === "house_a" ? 2.2 : 2.44;
        const length = name === "house_a" ? 2.89 : 2.36;
        const back = random() < 0.25 ? 0.35 : random() * 0.12;
        prop(name, side * (FRONTAGE + depth / 2 + back), z - length / 2, side < 0 ? Math.PI / 2 : -Math.PI / 2);
        z -= length + 0.25 + random() * 0.5;
      }
      // Trees behind the roofs, so the skyline is never a flat row.
      for (let tz = 8; tz > -36; tz -= 3 + random() * 2.5) {
        const name = random() < 0.55 ? "willow" : "pine";
        prop(name, side * (5.4 + random() * 2.2), tz, random() * Math.PI * 2, 1.1 + random() * 0.35);
      }
    }

    // Lantern posts along the verges, arms over the lane, and a pool of light
    // under each; none right at the eye, where a lantern would fill the frame.
    const pools: number[][] = [];
    [1.4, -3.2, -7.8, -12.4, -17, -21.6].forEach((z, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      prop("lantern_post", side * (LANE + 0.5), z, side < 0 ? 0 : Math.PI);
      if (pools.length < 8) pools.push([side * (LANE + 0.05), z, 1.5, 1]);
    });
    // Strings of lanterns across the street, high overhead, so they frame the
    // top of the view instead of hanging behind the lesson.
    for (const [z, lift] of [[2.6, 1.55], [-6.2, 1.45], [-14, 1.35]]) {
      const string = prop("lantern_string", 0, z, 0);
      if (string) string.scale.set(((FRONTAGE - 0.1) * 2) / 3.24, lift, 1);
    }
    // Bushes and rocks tucked along the verges.
    for (let z = 8; z > -26; z -= 1.4 + random() * 1.8) {
      const side = random() < 0.5 ? -1 : 1;
      const name = random() < 0.6 ? "bush" : random() < 0.5 ? "rock_a" : "rock_b";
      prop(name, side * (LANE + 0.45 + random() * 0.35), z, random() * Math.PI * 2, 0.55 + random() * 0.3);
    }
    // The far end: steps up to a pavilion between two pines.
    prop("stairs", 0, -31.2, 0, 1.25);
    prop("pavilion", 0, -34, 0, 1.55);
    prop("pine", -3.6, -33, 0.4, 1.35);
    prop("pine", 3.8, -32.4, 2.1, 1.45);

    // Lantern paper glows orange: darker under the lamps so lit faces never clip to white.
    let paper: Material | null = null;
    town.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh || (mesh.material as Material).name !== "lantern_paper") return;
      if (!paper) {
        const glow = (mesh.material as MeshToonMaterial).clone();
        glow.color.multiplyScalar(0.3);
        glow.emissiveIntensity = 1;
        paper = glow;
        owned.push(glow);
      }
      mesh.material = paper;
    });

    // Lantern light: a few warm lamps near the eye, a halo on every lantern.
    const lanterns = lanternsIn(town);
    const lamps = lanterns
      .filter((at) => at.z > -12)
      .sort((a, b) => b.z - a.z)
      .slice(0, 8);
    for (const at of lamps) {
      // Just under the lantern, so it lights the ground and walls, not its own paper.
      const lamp = new PointLight(new Color(look.lamp), 2.4, 5.5, 2);
      lamp.position.set(at.x, at.y - 0.5, at.z);
      scene.add(lamp);
    }
    const haloGeometry = new PlaneGeometry(1, 1);
    owned.push(haloGeometry);
    const view = camera.position;
    for (const at of lanterns) {
      const depth = view.z - at.z;
      if (depth < 3) continue;
      const fade = 1 - Math.min(1, Math.max(0, (depth - HAZE_NEAR) / (HAZE_FAR - HAZE_NEAR)));
      const material = new ShaderMaterial({
        vertexShader: UV_VERTEX,
        fragmentShader: HALO_FRAGMENT,
        uniforms: { uColor: { value: new Color(look.lamp) }, uStrength: { value: 0.45 * fade } },
        transparent: true,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        depthWrite: false,
      });
      owned.push(material);
      const halo = new Mesh(haloGeometry, material);
      halo.position.copy(at);
      halo.scale.setScalar(1);
      halo.lookAt(view);
      halo.renderOrder = 2;
      scene.add(halo);
    }

    // The ground: wide and deep enough to run past every edge into the haze.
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
    scene.add(new Mesh(groundGeometry, groundMaterial));
    return { scene, owned };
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
      // The street needs only the kit. A failed kit is not asked for again this
      // session (a reload tries afresh); the diorama tracks its own failures, so a
      // missing character model never takes the town away from the lessons.
      failed.add(planetId);
      onChange();
      return;
    }
    if (disposed || building !== planetId) return;
    building = null;
    const camera = new PerspectiveCamera(fovFor(width / height), width / height, 0.1, 120);
    aim(camera);
    const { scene, owned } = layOut(kit, kitModel, camera);
    const previous = built;
    built = { planetId, scene, camera, owned };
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
    draw() {
      if (!built || alpha <= 0.001) return;
      if (dirty) {
        const clearColor = new Color();
        renderer.getClearColor(clearColor);
        const clearAlpha = renderer.getClearAlpha();
        renderer.setRenderTarget(target);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, true, false);
        renderer.render(built.scene, built.camera);
        renderer.setRenderTarget(null);
        renderer.setClearColor(clearColor, clearAlpha);
        dirty = false;
      }
      compositeUniforms.uAlpha.value = alpha;
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(compositeScene, quadCamera);
      renderer.autoClear = autoClear;
    },
    settle() {
      alpha = shown() ? 1 : 0;
    },
    setMotion(allowed) {
      motion = allowed;
    },
    resize(w, h, dpr) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      target.setSize(Math.max(2, Math.round(width * dpr)), Math.max(2, Math.round(height * dpr)));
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
      target.dispose();
      composite.dispose();
      quad.dispose();
    },
  };
}
