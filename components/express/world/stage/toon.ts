import { Color, MeshToonMaterial, type WebGLProgramParametersWithUniforms } from "three";

/**
 * The world's toon surface: MeshToonMaterial plus two touches of paint. A cool
 * rim of dusk light on edges turned away from the viewer, and a soft mottling
 * (two sizes of noise, in the model's own metres) so no face is one flat colour.
 *
 * It is a subclass, not a patched instance, so every `clone()` (lit and unlit
 * paper, tinted pad tops, the boss's embers) keeps the look. A material that
 * sets its own `onBeforeCompile` must call `paintToon` first.
 */
export class ToonSurfaceMaterial extends MeshToonMaterial {
  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms) {
    paintToon(shader);
  }

  override customProgramCacheKey() {
    return "toon-surface";
  }
}

const RIM = new Color("#8fb4ff");

const VERTEX_HEAD = /* glsl */ `
varying vec3 vPaintAt;
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform vec3 uRim;
varying vec3 vPaintAt;
float paintHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float paintNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(paintHash(i), paintHash(i + vec3(1, 0, 0)), f.x), mix(paintHash(i + vec3(0, 1, 0)), paintHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(paintHash(i + vec3(0, 0, 1)), paintHash(i + vec3(1, 0, 1)), f.x), mix(paintHash(i + vec3(0, 1, 1)), paintHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
`;

/** Adds the rim and the mottling to a toon shader that is about to compile. */
export function paintToon(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.uRim = { value: RIM };
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>${VERTEX_HEAD}`)
    // Before any sway a later patch adds, so the paint stays put on moving leaves and cloth.
    .replace("#include <begin_vertex>", "vPaintAt = position;\n#include <begin_vertex>");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>${FRAGMENT_HEAD}`)
    .replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float paintTone = paintNoise(vPaintAt * 3.1) * 0.65 + paintNoise(vPaintAt * 11.0) * 0.35;
      diffuseColor.rgb *= 0.88 + 0.24 * paintTone;`,
    )
    .replace(
      "#include <opaque_fragment>",
      `float rim = 1.0 - saturate(dot(normal, isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition)));
      outgoingLight += uRim * (rim * rim * rim) * 0.13;
      #include <opaque_fragment>`,
    );
}
