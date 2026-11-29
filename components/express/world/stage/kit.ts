import {
  BackSide,
  Color,
  DataTexture,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  Object3D,
  RedFormat,
  type Material,
  type MeshStandardMaterial,
} from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { regionKits } from "./biomes";
import { loadGeChanPuppet } from "./ge-chan-puppet";
import { ToonSurfaceMaterial } from "./toon";

/**
 * What the planet's 3D scenes share: the model cache (a planet's kit, mascot
 * and boss load once for its region diorama and its lesson street), the toon
 * look, the ink outline and a few shader and layout helpers.
 */

const loader = new GLTFLoader();
const models = new Map<string, Promise<GLTF>>();
let toonRamp: DataTexture | null = null;

/** Loads a model once and turns its materials toon; a failed load is forgotten so a reload tries again. */
export function loadModel(url: string) {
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

/** Starts loading a planet's kit, mascot and boss before the learner needs them. */
export function prefetchKit(planetId: string) {
  const kit = regionKits[planetId];
  if (!kit) return;
  for (const url of [kit.kit, kit.boss]) loadModel(url).catch(() => {});
  if (kit.mascot.endsWith(".json")) loadGeChanPuppet(kit.mascot).catch(() => {});
  else loadModel(kit.mascot).catch(() => {});
}

/** Four soft bands of light, so the kit reads as painted rather than plastic. */
function ramp() {
  if (!toonRamp) {
    toonRamp = new DataTexture(new Uint8Array([112, 164, 218, 255]), 4, 1, RedFormat);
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
export function outline(root: Object3D, width: number, color = "#1f2a44") {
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
    if (mesh.isMesh && !/face|blush|glow|ember|bangs/i.test(mesh.name + ((mesh.material as Material).name ?? ""))) meshes.push(mesh);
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
  const made = new Map<Material, ToonSurfaceMaterial>();
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const swap = (material: Material) => {
      const existing = made.get(material);
      if (existing) return existing;
      const source = material as MeshStandardMaterial;
      const toon = new ToonSurfaceMaterial({
        name: source.name,
        // The shading baked into the model's corners.
        vertexColors: source.vertexColors,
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

export const NOISE = /* glsl */ `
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

export const UV_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** A seeded random stream, so a scene's scenery is the same on every visit. */
export function seeded(text: string) {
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
