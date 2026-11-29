import {
  BufferAttribute,
  CircleGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshToonMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import type { RegionKit } from "./biomes";
import { NOISE } from "./kit";

/**
 * Meadow dressing shared by the region trail and the province map (owner,
 * 2026-11-27: the trail should look "less muddy and flat"): a painted grass
 * ground in broad, gentle swells of tone with short grass strokes, low grassy
 * mounds and a pond for relief away from the path, and soft contact shadows
 * that seat every prop on the ground. Everything sits on the ground plane
 * (y = 0), so the trail's screen alignment, which assumes flat ground, holds.
 */

/**
 * Painted grass as a GLSL function of ground position: broad swells of
 * sunlit and shaded meadow, grass strokes, a few flowers. Needs NOISE and the
 * uGrass, uShade and uMoss uniforms.
 */
export const MEADOW_GLSL = /* glsl */ `
vec3 meadow(vec2 p) {
  // Broad, soft swells of tone; never the dark blotches that read as mud.
  float swell = fbm2(p * 0.11 + 4.1);
  vec3 col = mix(uShade, uGrass, smoothstep(0.22, 0.62, swell));
  col = mix(col, uMoss, smoothstep(0.52, 0.86, fbm2(p * 0.17 + 9.3)) * 0.6);
  // Painted grass: short strokes in a jittered grid, each a shade lighter or darker.
  vec2 g = p * vec2(5.0, 3.6);
  vec2 cell = floor(g);
  float h = hash12(cell);
  vec2 q = fract(g) - 0.5 - (vec2(hash12(cell + 3.1), hash12(cell + 7.7)) - 0.5) * 0.55;
  float a = (h - 0.5) * 0.8;
  vec2 dir = vec2(sin(a), cos(a));
  float along = abs(dot(q, dir));
  float across = abs(dot(q, vec2(dir.y, -dir.x)));
  float stroke = (1.0 - smoothstep(0.035, 0.07, across)) * (1.0 - smoothstep(0.16, 0.26, along));
  col *= 1.0 + stroke * (h > 0.45 ? 0.12 : -0.1);
  // Scattered flowers: warm lantern-lit petals and a few pale ones.
  vec2 fc = floor(p * 2.6);
  float seed = hash12(fc);
  vec2 local = fract(p * 2.6) - 0.5 - (vec2(hash12(fc + 7.0), hash12(fc + 3.0)) - 0.5) * 0.6;
  float flower = step(0.972, seed) * (1.0 - smoothstep(0.035, 0.06, length(local)));
  vec3 petal = seed > 0.986 ? vec3(0.96, 0.93, 0.86) : vec3(1.0, 0.72, 0.45);
  col = mix(col, petal, flower * 0.8);
  return col;
}
`;

/** The meadow as a whole ground. */
export const MEADOW_FRAGMENT = /* glsl */ `
uniform vec3 uGrass;
uniform vec3 uShade;
uniform vec3 uMoss;
varying vec2 vXZ;
${NOISE}
${MEADOW_GLSL}
void main() {
  gl_FragColor = vec4(meadow(vXZ), 1.0);
}
`;

/** Ground-plane uniforms for MEADOW_FRAGMENT from a region kit. */
export function meadowUniforms(kit: RegionKit) {
  return {
    uGrass: { value: new Color(kit.ground.grass) },
    uShade: { value: new Color(kit.ground.shade) },
    uMoss: { value: new Color(kit.ground.moss) },
  };
}

const SHADOW_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const SHADOW_FRAGMENT = /* glsl */ `
uniform float uStrength;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  gl_FragColor = vec4(0.02, 0.05, 0.04, (1.0 - smoothstep(0.15, 1.0, d)) * uStrength);
}
`;

/** Soft contact shadows, one draw for all: each spot is (x, z, radius) in ground units. */
export function contactShadows(spots: readonly { x: number; z: number; r: number }[], strength = 0.42) {
  const geometry = new PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  const material = new ShaderMaterial({
    vertexShader: SHADOW_VERTEX,
    fragmentShader: SHADOW_FRAGMENT,
    uniforms: { uStrength: { value: strength } },
    transparent: true,
    depthWrite: false,
  });
  const mesh = new InstancedMesh(geometry, material, Math.max(1, spots.length));
  mesh.count = spots.length;
  const matrix = new Matrix4();
  spots.forEach((spot, index) => {
    // Slightly forward of the prop (towards the viewer), where its foot meets the ground.
    matrix.makeScale(spot.r * 2.4, 1, spot.r * 2.0).setPosition(spot.x, 0.004, spot.z + spot.r * 0.12);
    mesh.setMatrixAt(index, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return { mesh, dispose: () => (geometry.dispose(), material.dispose()) };
}

/**
 * A low grassy mound: a softened dome, the kit's grass at its foot and its
 * sunlit moss on top. Radius and height in ground units; `jitter` (0 to 1)
 * gives each a slightly uneven crown.
 */
export function makeMound(kit: RegionKit, radius: number, height: number, depth: number, random: () => number, shared?: MeshToonMaterial) {
  const geometry = new SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const position = geometry.getAttribute("position") as BufferAttribute;
  const colors = new Float32Array(position.count * 3);
  const foot = new Color(kit.ground.grass);
  // The crown catches the light a little; full moss reads as a lime blob.
  const top = new Color(kit.ground.grass).lerp(new Color(kit.ground.moss), 0.45);
  const tint = new Color();
  const lean = (random() - 0.5) * 0.5;
  const bumpA = random() * Math.PI * 2;
  const v = new Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    // A rounder shoulder and a flatter crown than a hemisphere: reads as a hill, not a dome.
    const up = Math.pow(Math.max(0, v.y), 0.8);
    const bump = 1 + 0.08 * Math.sin(Math.atan2(v.z, v.x) * 3 + bumpA) * up;
    position.setXYZ(i, v.x * bump, up * (1 + lean * v.x), v.z * bump);
    tint.copy(foot).lerp(top, Math.min(1, up * 1.15));
    colors.set([tint.r, tint.g, tint.b], i * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  // Mounds that share a material can be drawn together; the caller then disposes it.
  const material = shared ?? new MeshToonMaterial({ vertexColors: true });
  const mesh = new Mesh(geometry, material);
  mesh.scale.set(radius, height, depth);
  // Sunk a hair so its foot never shows a seam above the ground.
  mesh.position.y = -0.01;
  return { mesh, dispose: () => (geometry.dispose(), shared ? undefined : material.dispose()) };
}

const WATER_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** Still dusk water: the sky in it, slow rings from two spots, a lantern glint, a pale shore. */
const WATER_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uSky;
uniform vec3 uGlint;
uniform vec3 uShore;
varying vec2 vUv;
void main() {
  vec2 q = vUv - 0.5;
  float r = length(q) * 2.0;
  // The far half mirrors the bright sky, the near half the deep water.
  vec3 col = mix(uDeep, uSky, smoothstep(-0.5, 0.45, q.y) * 0.5);
  float rings = 0.0;
  vec2 c1 = vec2(-0.16, 0.08);
  vec2 c2 = vec2(0.2, -0.1);
  rings += smoothstep(0.82, 1.0, sin(length(q - c1) * 46.0 - uTime * 1.6)) * (1.0 - smoothstep(0.0, 0.42, length(q - c1)));
  rings += smoothstep(0.82, 1.0, sin(length(q - c2) * 40.0 - uTime * 1.3 + 2.0)) * (1.0 - smoothstep(0.0, 0.36, length(q - c2)));
  col += uSky * rings * 0.22;
  // A lantern's reflection: a soft warm streak.
  float glint = exp(-pow((q.x + 0.12) * 9.0, 2.0)) * smoothstep(0.42, -0.1, q.y) * smoothstep(-0.48, -0.2, q.y);
  col += uGlint * glint * (0.35 + 0.1 * sin(uTime * 2.3));
  col = mix(col, uShore, smoothstep(0.8, 0.95, r) * 0.7);
  gl_FragColor = vec4(col, 1.0 - smoothstep(0.95, 1.0, r));
}
`;

/** A small pond: an oval of dusk water on the ground. */
export function makePond(kit: RegionKit, radius: number, depth: number) {
  const geometry = new CircleGeometry(1, 48);
  geometry.rotateX(-Math.PI / 2);
  const material = new ShaderMaterial({
    vertexShader: WATER_VERTEX,
    fragmentShader: WATER_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new Color("#173a4f") },
      uSky: { value: new Color(kit.light.sky).lerp(new Color("#4f7fae"), 0.72) },
      uGlint: { value: new Color(kit.street.lamp) },
      uShore: { value: new Color(kit.ground.moss) },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  const mesh = new Mesh(geometry, material);
  mesh.scale.set(radius, 1, depth);
  mesh.position.y = 0.006;
  mesh.renderOrder = 1;
  const group = new Group();
  group.add(mesh);
  return {
    group,
    setTime: (time: number) => {
      material.uniforms.uTime.value = time;
    },
    dispose: () => (geometry.dispose(), material.dispose()),
  };
}
