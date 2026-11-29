import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LinearFilter,
  Mesh,
  MeshToonMaterial,
  PlaneGeometry,
  Shape,
  ShaderMaterial,
  Vector2,
  type WebGLProgramParametersWithUniforms,
} from "three";
import type { RegionKit } from "./biomes";
import { NOISE } from "./kit";
import { MEADOW_GLSL, meadowUniforms } from "./meadow";

/**
 * A planet's landing as one country in a dusk sea (owner, 2026-11-27: "a map
 * like provinces within a nation", "less muddy and flat"). Each province is a
 * slab whose top is the ground plane (y = 0), so everything the trail stands
 * on (pads, road, Ge-chan, scenery) stands here unchanged and the HTML links
 * line up with the flat-ground projection. Inset bevels leave a groove along
 * every border; earth cliffs drop to the sea, which lies below; the province
 * to continue has a gold rim; provinces not reached yet lie under drifting
 * mist.
 */

export type CountryShapes = {
  /** Province outlines in trail px (x from the left, y from the top). */
  provinces: readonly (readonly { x: number; y: number }[])[];
  coast: readonly { x: number; y: number }[];
};

export type ProvinceState = "lit" | "current" | "dim";

export type Country = {
  group: Group;
  /** The mist, which drifts with the clock over the land. */
  mist: Mesh[];
  /** The sea under the land, its swell moving with the clock. */
  sea: Mesh<PlaneGeometry, ShaderMaterial>;
  /** True when a trail-px point is on land. */
  isLand(x: number, y: number): boolean;
  /** The province a trail-px point is in, or -1 for the sea. */
  provinceAt(x: number, y: number): number;
  setTime(time: number): void;
  dispose(): void;
};

/** How far below the province tops the sea lies, in ground units. */
const SEA = 0.36;
/** The bevel on every province's edge: the border groove is twice its width. */
const BEVEL = 0.05;
/** The mist's height over the ground. */
const MIST = 0.42;

const TOP_VERTEX = /* glsl */ `
varying vec2 vXZ;
void main() {
  vXZ = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/**
 * A province's top: the meadow, nudged in hue per province, with planted fields
 * in a patchwork and flecks of wild growth; washed out until reached.
 */
const TOP_FRAGMENT = /* glsl */ `
uniform vec3 uGrass;
uniform vec3 uShade;
uniform vec3 uMoss;
uniform vec3 uTint;
uniform float uDim;
varying vec2 vXZ;
${NOISE}
${MEADOW_GLSL}
void main() {
  vec3 col = meadow(vXZ) * uTint;
  // Fields: some cells of a slanted grid are ploughed in rows inside a low bank.
  vec2 lot = mat2(0.94, 0.34, -0.34, 0.94) * (vXZ + (noise2(vXZ * 0.9) - 0.5) * 0.35) * vec2(0.62, 0.9);
  vec2 id = floor(lot);
  float pick = hash12(id + 21.0);
  if (pick > 0.7) {
    vec2 q = fract(lot) - 0.5;
    float field = (1.0 - smoothstep(0.36, 0.40, abs(q.x))) * (1.0 - smoothstep(0.34, 0.38, abs(q.y)));
    float bank = (1.0 - smoothstep(0.42, 0.46, abs(q.x))) * (1.0 - smoothstep(0.40, 0.44, abs(q.y))) - field;
    float rows = 0.5 + 0.5 * sin((pick > 0.85 ? lot.x : lot.y) * 46.0);
    vec3 crop = pick > 0.9 ? vec3(0.86, 0.68, 0.30) : (pick > 0.8 ? uMoss * 1.25 : uGrass * vec3(1.15, 1.18, 0.8));
    col = mix(col, crop * (0.78 + 0.3 * rows) * uTint, field * 0.8);
    col = mix(col, uShade * 0.75, max(bank, 0.0) * 0.7);
  }
  // Scrub: small dark crowns with a lit upper side.
  vec2 scrub = vXZ * 3.4;
  vec2 at = fract(scrub) - 0.5 - (vec2(hash12(floor(scrub) + 31.0), hash12(floor(scrub) + 37.0)) - 0.5) * 0.5;
  float grows = step(0.9, hash12(floor(scrub) + 43.0)) * step(pick, 0.7);
  float crown = grows * (1.0 - smoothstep(0.17, 0.21, length(at)));
  col = mix(col, uShade * (at.y < -0.04 ? 1.15 : 0.66) * uTint, crown * 0.85);
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(luma) * vec3(0.84, 0.92, 1.0) * 0.9, uDim * 0.38);
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Rock strata and cracks in the cliffs, added to their toon shading. */
function paintCliff(shader: WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vCliff;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCliff = position;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec3 vCliff;\n${NOISE}`)
    .replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      if (vCliff.y < -${(BEVEL * 1.05).toFixed(4)}) {
        float along = vCliff.x + vCliff.z;
        float layer = vCliff.y * 17.0 + noise2(vec2(along * 2.4, 1.0)) * 1.3;
        diffuseColor.rgb *= 0.8 + 0.34 * hash12(vec2(floor(layer), 3.0));
        diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.82, 1.0, fract(layer));
        diffuseColor.rgb *= 1.0 - 0.35 * step(0.8, noise2(vec2(along * 13.0, vCliff.y * 3.0)));
      }`,
    );
}

const SEA_VERTEX = /* glsl */ `
varying vec2 vXZ;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vXZ = position.xy * vec2(1.0, -1.0) + uOrigin;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/**
 * Dusk water: deep far out, shallow and laced with light along the coast, broken
 * surf, drifting ripple crests and slow glints on the swell.
 */
const SEA_FRAGMENT = /* glsl */ `
uniform sampler2D uShore;
uniform vec2 uShoreSize;
uniform vec2 uShoreOrigin;
uniform float uK;
uniform float uSin;
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uFoam;
uniform vec3 uSky;
varying vec2 vXZ;
${NOISE}
void main() {
  // Back to trail px, where the coast mask was drawn.
  vec2 px = vec2(vXZ.x * uK, vXZ.y * uK * uSin);
  vec2 uv = (px - uShoreOrigin) / uShoreSize;
  // The mask is white everywhere it reaches; its alpha is the falloff.
  float near = texture2D(uShore, vec2(uv.x, 1.0 - uv.y)).a;
  vec3 col = mix(uDeep, uShallow, smoothstep(0.0, 0.45, near));
  // Light moving over the sand in the shallows: thin lines where two drifts cross.
  float webA = noise2(px * 0.055 + vec2(uTime * 0.22, uTime * 0.10));
  float webB = noise2(px * 0.055 + 31.0 - vec2(uTime * 0.17, uTime * 0.14));
  float web = 1.0 - smoothstep(0.0, 0.11, abs(webA - webB));
  col += uFoam * web * smoothstep(0.14, 0.40, near) * 0.11;
  // A few swell lines running along the coast, drifting in.
  float band = sin(near * 34.0 - uTime * 1.3);
  col += uFoam * smoothstep(0.9, 1.0, band) * smoothstep(0.06, 0.18, near) * (1.0 - smoothstep(0.3, 0.4, near)) * 0.18;
  // Surf at the foot of the cliffs, broken into lace.
  float lace = noise2(px * 0.16 + vec2(uTime * 0.35, -uTime * 0.21));
  col = mix(col, uFoam, smoothstep(0.43, 0.5, near + (lace - 0.5) * 0.09) * (0.32 + 0.34 * lace));
  // Short ripple crests on the open water, each a thin dash that swells and fades.
  vec2 wave = vec2(px.x * 0.022 + noise2(px * 0.012) * 2.0, px.y * 0.11);
  vec2 id = floor(wave);
  vec2 q = fract(wave) - vec2(0.5, 0.5 + (hash12(id) - 0.5) * 0.5);
  float swell = 0.5 + 0.5 * sin(uTime * 0.9 + hash12(id + 5.0) * 6.2831);
  float crest = (1.0 - smoothstep(0.04, 0.11, abs(q.y + q.x * q.x * 0.5))) * (1.0 - smoothstep(0.16, 0.42, abs(q.x)));
  col += uSky * crest * swell * step(0.55, hash12(id + 9.0)) * (1.0 - smoothstep(0.12, 0.34, near)) * 0.13;
  // Long, thin glints on the open water.
  float glint = fbm2(px * vec2(0.01, 0.07) + vec2(uTime * 0.06, uTime * 0.02));
  col += uSky * smoothstep(0.7, 0.76, glint) * 0.16 * (1.0 - smoothstep(0.0, 0.3, near));
  gl_FragColor = vec4(col, 1.0);
}
`;

const MIST_VERTEX = /* glsl */ `
attribute float aInner;
varying float vInner;
varying vec2 vXZ;
void main() {
  vInner = aInner;
  vXZ = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** Mist over a province not reached yet: thick in the middle, thinning to its borders. */
const MIST_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3 uColor;
varying float vInner;
varying vec2 vXZ;
${NOISE}
void main() {
  float drift = fbm2(vXZ * 0.55 + vec2(uTime * 0.05, -uTime * 0.03));
  float puff = fbm2(vXZ * 1.3 - vec2(uTime * 0.08, 0.0));
  // Wisps rather than a blanket: the land still reads green beneath.
  float alpha = (0.12 + 0.42 * smoothstep(0.42, 0.8, drift) + 0.1 * puff) * smoothstep(0.0, 0.5, vInner);
  gl_FragColor = vec4(uColor, alpha * 0.7);
}
`;

/** Gentle hue nudges so neighbouring provinces read as separate lands. */
const TINTS = [
  [1, 1, 1],
  [1.05, 1.0, 0.9],
  [0.94, 1.03, 1.0],
  [1.03, 0.98, 0.94],
  [0.97, 1.02, 0.92],
] as const;

export function buildCountry(
  kit: RegionKit,
  shapes: CountryShapes,
  states: readonly ProvinceState[],
  projection: { K: number; SIN: number; COS: number; width: number; height: number },
): Country {
  const { K, SIN, COS } = projection;
  const group = new Group();
  const disposables: { dispose(): void }[] = [];
  const timed: ShaderMaterial[] = [];
  const mists: Mesh[] = [];
  const gx = (x: number) => x / K;
  const gz = (y: number, h = 0) => (y / K + h * COS) / SIN;

  // Provinces: bevelled slabs, tops at the ground plane.
  const ink = new Color(kit.ground.shade).multiplyScalar(0.32).lerp(new Color("#2b2117"), 0.5);
  const gold = new Color("#ffc861");
  const cliff = new Color(kit.ground.dirt).multiplyScalar(0.72);
  const cliffFoot = new Color(kit.ground.dirt).multiplyScalar(0.36).lerp(new Color("#1d2a33"), 0.4);
  const tint = new Color();
  shapes.provinces.forEach((outline, index) => {
    if (outline.length < 3) return;
    const shape = new Shape(outline.map((p) => new Vector2(gx(p.x), gz(p.y))));
    const geometry = new ExtrudeGeometry(shape, {
      depth: SEA + 0.12,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: BEVEL,
      bevelOffset: -BEVEL,
      bevelSegments: 2,
      curveSegments: 1,
    });
    // Shape y becomes ground z; the extrusion runs down; the top (the bevel's crown) ends at y = 0.
    geometry.rotateX(Math.PI / 2);
    geometry.translate(0, -BEVEL, 0);
    // The rim is the border's colour and the cliff below it earth, darkening to the sea.
    const position = geometry.getAttribute("position") as BufferAttribute;
    const colors = new Float32Array(position.count * 3);
    const current = states[index] === "current";
    for (let v = 0; v < position.count; v += 3) {
      const y = (position.getY(v) + position.getY(v + 1) + position.getY(v + 2)) / 3;
      if (y > -BEVEL * 1.05) tint.copy(current ? gold : ink);
      else tint.copy(cliff).lerp(cliffFoot, Math.min(1, (-y - BEVEL) / SEA));
      for (let k = 0; k < 3; k++) colors.set([tint.r, tint.g, tint.b], (v + k) * 3);
    }
    geometry.setAttribute("color", new BufferAttribute(colors, 3));
    const [r, g, b] = TINTS[index % TINTS.length];
    const top = new ShaderMaterial({
      vertexShader: TOP_VERTEX,
      fragmentShader: TOP_FRAGMENT,
      uniforms: {
        ...meadowUniforms(kit),
        uTint: { value: new Color(r, g, b) },
        uDim: { value: states[index] === "dim" ? 1 : 0 },
      },
    });
    const side = new MeshToonMaterial({ vertexColors: true });
    side.customProgramCacheKey = () => "country-cliff";
    side.onBeforeCompile = paintCliff;
    if (current) {
      side.emissive = new Color("#8a5a12");
      side.emissiveIntensity = 0.5;
    }
    const mesh = new Mesh(geometry, [top, side]);
    group.add(mesh);
    disposables.push(geometry, top, side);

    // Mist over a province not reached yet: a fan from its middle, so it thins to the border.
    if (states[index] !== "dim") return;
    const centre = outline.reduce((sum, p) => ({ x: sum.x + p.x / outline.length, y: sum.y + p.y / outline.length }), { x: 0, y: 0 });
    const ring = outline.map((p) => [gx(p.x), MIST, gz(p.y, MIST)]);
    const positions = new Float32Array((ring.length + 1) * 3);
    const inner = new Float32Array(ring.length + 1);
    positions.set([gx(centre.x), MIST, gz(centre.y, MIST)], 0);
    inner[0] = 1;
    ring.forEach((point, i) => positions.set(point, (i + 1) * 3));
    const indices: number[] = [];
    for (let i = 0; i < ring.length; i++) indices.push(0, 1 + ((i + 1) % ring.length), 1 + i);
    const mistGeometry = new BufferGeometry();
    mistGeometry.setAttribute("position", new BufferAttribute(positions, 3));
    mistGeometry.setAttribute("aInner", new BufferAttribute(inner, 1));
    mistGeometry.setIndex(indices);
    const mist = new ShaderMaterial({
      vertexShader: MIST_VERTEX,
      fragmentShader: MIST_FRAGMENT,
      uniforms: { uTime: { value: 0 }, uColor: { value: new Color("#c7d2e6") } },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    });
    const mistMesh = new Mesh(mistGeometry, mist);
    mistMesh.renderOrder = 3;
    group.add(mistMesh);
    mists.push(mistMesh);
    timed.push(mist);
    disposables.push(mistGeometry, mist);
  });

  // The coast mask: the island filled and blurred outward, in trail px, a quarter size.
  const margin = 200;
  const scale = 0.25;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(2, Math.ceil((projection.width + margin * 2) * scale));
  canvas.height = Math.max(2, Math.ceil((projection.height + margin * 2) * scale));
  const context = canvas.getContext("2d");
  if (context && shapes.coast.length > 2) {
    context.scale(scale, scale);
    context.translate(margin, margin);
    context.beginPath();
    shapes.coast.forEach((p, i) => (i === 0 ? context.moveTo(p.x, p.y) : context.lineTo(p.x, p.y)));
    context.closePath();
    context.fillStyle = "#fff";
    // shadowBlur is in canvas pixels; two passes give a long, soft falloff.
    context.shadowColor = "#fff";
    context.shadowBlur = 22;
    context.fill();
  }
  const shore = new CanvasTexture(canvas);
  shore.wrapS = ClampToEdgeWrapping;
  shore.wrapT = ClampToEdgeWrapping;
  shore.minFilter = LinearFilter;
  shore.magFilter = LinearFilter;
  shore.generateMipmaps = false;
  disposables.push(shore);

  // The sea: a sheet under the whole map and well past its edges.
  const x0 = gx(-400);
  const x1 = gx(projection.width + 400);
  const z0 = gz(-500);
  const z1 = gz(projection.height + 600);
  const seaGeometry = new PlaneGeometry(x1 - x0, z1 - z0);
  const sea = new ShaderMaterial({
    vertexShader: `uniform vec2 uOrigin;\n${SEA_VERTEX}`,
    fragmentShader: SEA_FRAGMENT,
    uniforms: {
      uOrigin: { value: new Vector2((x0 + x1) / 2, (z0 + z1) / 2) },
      uShore: { value: shore },
      uShoreSize: { value: new Vector2(canvas.width / scale, canvas.height / scale) },
      uShoreOrigin: { value: new Vector2(-margin, -margin) },
      uK: { value: K },
      uSin: { value: SIN },
      uTime: { value: 0 },
      uDeep: { value: new Color("#142a44") },
      uShallow: { value: new Color("#2f6f86") },
      uFoam: { value: new Color("#dfeef0") },
      uSky: { value: new Color(kit.light.sky) },
    },
  });
  const seaMesh = new Mesh(seaGeometry, sea);
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.set((x0 + x1) / 2, -SEA, (z0 + z1) / 2);
  group.add(seaMesh);
  timed.push(sea);
  disposables.push(seaGeometry, sea);

  const inside = (point: { x: number; y: number }, outline: readonly { x: number; y: number }[]) => {
    let hit = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const a = outline[i];
      const b = outline[j];
      if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
    }
    return hit;
  };

  return {
    group,
    mist: mists,
    sea: seaMesh,
    isLand: (x, y) => inside({ x, y }, shapes.coast),
    provinceAt: (x, y) => shapes.provinces.findIndex((outline) => inside({ x, y }, outline)),
    setTime(time) {
      for (const material of timed) material.uniforms.uTime.value = time;
    },
    dispose() {
      for (const item of disposables) item.dispose();
    },
  };
}
