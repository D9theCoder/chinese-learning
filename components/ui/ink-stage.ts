"use client";
import {
  Color,
  DataTexture,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  WebGLRenderer,
} from "three";

/** Everything one frame of the ink needs; ink-carve.ts derives it from its timeline. */
export type InkFrame = {
  /** 0..1 reach of the ink front. */
  flood: number;
  /** 0..1 brush-to-seal morph of each character, in reading order; 0 is the
   * brush at rest, 1 the settled seal. Each character turns when the ink reaches it. */
  morph: readonly number[];
};

export type InkStage = {
  /** Re-reads layout, colours and glyph shapes; call when a hover starts.
   * Returns each character's distance (tile px) from the origin to its nearest edge. */
  prepare(origin: { x: number; y: number }, reach: number): number[];
  render(frame: InkFrame): void;
  dispose(): void;
};

type StageParts = {
  tile: HTMLElement;
  brush: SVGGElement;
  seal: SVGGElement;
};

// Blur radii (CSS px) packed into the R, G, B and A channels of each glyph
// texture. The shader walks between them, so a stroke can soften into wet
// ink and resolve again without any per-frame blurring.
const blurLevels = [0, 5, 13, 28];
/** Characters per mark the shader can turn independently. */
const maxChars = 4;

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform vec2 uSize;
  uniform vec2 uOrigin;
  uniform float uReach;
  uniform float uFlood;
  uniform float uCount;
  uniform float uCenters[4];
  uniform float uMorphs[4];
  uniform float uSeed;
  uniform sampler2D uBrush;
  uniform sampler2D uSeal;
  uniform vec3 uInk;
  uniform vec3 uInkDeep;
  uniform vec3 uBrushColor;
  uniform vec3 uBrushInked;
  uniform vec3 uSealColor;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
    for (int octave = 0; octave < 5; octave++) {
      value += amplitude * noise(p);
      p = turn * p * 2.03 + 17.1;
      amplitude *= 0.5;
    }
    return value;
  }
  // Paper fibres: short hairlines at random angles, scattered through the
  // sheet. Ink wicks along them past its own edge, as on unsized xuan paper.
  float fibres(vec2 p) {
    float size = 16.0;
    vec2 cell = floor(p / size);
    float best = 0.0;
    for (int i = -1; i <= 1; i++) {
      for (int j = -1; j <= 1; j++) {
        vec2 c = cell + vec2(float(i), float(j));
        float seed = hash(c + uSeed);
        if (seed < 0.35) continue;
        vec2 origin = (c + vec2(hash(c + 3.1), hash(c + 7.7))) * size;
        float angle = hash(c + 1.3) * 6.2832;
        vec2 direction = vec2(cos(angle), sin(angle));
        float extent = 6.0 + hash(c + 5.0) * 15.0;
        vec2 q = p - origin;
        float along = clamp(dot(q, direction), -extent, extent);
        // A slight curl, so no fibre is a ruled line.
        vec2 bend = vec2(-direction.y, direction.x) * along * along * 0.012 * (seed - 0.6);
        float gap = distance(q, direction * along + bend);
        best = max(best, smoothstep(1.3, 0.15, gap) * (1.0 - 0.7 * abs(along) / extent));
      }
    }
    return best;
  }
  float level(vec4 field, float lvl) {
    return lvl < 1.0 ? mix(field.r, field.g, lvl)
      : lvl < 2.0 ? mix(field.g, field.b, lvl - 1.0)
      : mix(field.b, field.a, lvl - 2.0);
  }

  void main() {
    vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize;

    // ---- The flood: ink poured onto paper -------------------------------
    // Nothing here is round. The pour's outline comes from its direction:
    // a few broad lobes and long tongues that run where the paper lets them,
    // then a domain-warped, ragged edge, so every hover spills differently.
    vec2 offset = p - uOrigin;
    vec2 warp = vec2(fbm(p * 0.0045 + uSeed), fbm(p * 0.0045 - uSeed + 9.2)) - 0.5;
    vec2 bent = offset + warp * (90.0 + 0.55 * uFlood * uReach);
    float reach = length(bent);
    float angle = atan(bent.y, bent.x);
    vec2 around = vec2(cos(angle), sin(angle));
    float lobes = fbm(around * 1.4 + uSeed * 1.7);
    float tongues = pow(fbm(around * 3.2 - uSeed), 3.0) * 2.4;
    float radius = uFlood * uReach;
    float shape = 0.45 + 0.9 * lobes + tongues * (0.4 + 0.6 * uFlood);
    float ragged = fbm(p * 0.02 + warp * 3.0 + uSeed * 3.0) - 0.5;
    float front = radius * shape + ragged * 46.0 * min(1.0, uFlood * 3.0);
    // The pour keeps spreading until it has soaked the whole tile.
    float soaked = smoothstep(0.78, 1.0, uFlood);
    float wet = 1.0 - soaked;
    float fibre = fibres(p);
    float near = smoothstep(front + 34.0, front, reach);
    float core = max(smoothstep(front + 1.5, front - 6.0, reach), fibre * near * wet);
    core = max(core, soaked);
    // A pale wash bleeds out ahead of the body and is swallowed by it.
    float wash = smoothstep(front + 70.0 * wet, front, reach) * (0.18 + 0.2 * fbm(p * 0.03 + uSeed)) * wet;
    // Satellite splatter thrown off by the first impact, flung along the tongues.
    float splash = 0.0;
    float impact = smoothstep(0.0, 0.06, uFlood);
    for (int index = 0; index < 11; index++) {
      float i = float(index);
      float fling = hash(vec2(i, uSeed)) * 6.2832;
      float spread = 34.0 + hash(vec2(uSeed, i)) * 120.0;
      float size = (1.5 + pow(hash(vec2(i * 3.1, uSeed + 1.0)), 2.0) * 9.0) * impact;
      vec2 centre = uOrigin + vec2(cos(fling), sin(fling) * 0.8) * spread * (0.55 + 0.45 * impact);
      vec2 stretch = (p - centre) * mat2(cos(fling), sin(fling), -sin(fling), cos(fling)) * vec2(0.6, 1.0);
      float rough = 1.0 + 0.5 * (noise(p * 0.35 + i * 7.0) - 0.5);
      splash = max(splash, smoothstep(size + 1.0, size - 1.0, length(stretch) * rough));
    }
    float density = clamp(max(max(core, wash), splash), 0.0, 1.0);
    // Drying ink gathers at its edge; inside, the wash keeps a slow tonal drift.
    float rim = exp(-pow((front - reach) / 18.0, 2.0)) * core * wet;
    float tone = fbm(p * 0.008 - uSeed) - 0.5;
    vec3 ink = mix(uInk, uInkDeep, clamp(rim * 0.8 + tone * 0.6 * wet + 0.25 * fibre * near * wet, 0.0, 1.0));
    float floodAlpha = density;

    // ---- The mark: brush script dissolves, seal script soaks in -----------
    // The brush lets go of its ink like a stroke dropped into water: it
    // softens, curls into smoke and sinks into the flood's own colour.
    // Each character turns on its own clock, started when the ink reaches it;
    // neighbours blend across the gap between them. The pixel's own wetness
    // gates it, so a stroke never turns before ink is actually on it.
    float morph = uMorphs[0];
    for (int i = 1; i < 4; i++) {
      if (float(i) < uCount) morph = mix(morph, uMorphs[i], smoothstep(-12.0, 12.0, p.x - 0.5 * (uCenters[i - 1] + uCenters[i])));
    }
    morph *= smoothstep(0.05, 0.7, core);
    float release = smoothstep(0.0, 0.7, morph);
    vec2 curl = (vec2(fbm(p * 0.012 + 3.0 + release), fbm(p * 0.012 + 8.0 - release)) - 0.5) * 120.0 * release;
    vec2 atBrush = (p + curl) / uSize;
    atBrush.y = 1.0 - atBrush.y;
    float brushField = level(texture2D(uBrush, atBrush), 2.6 * pow(release, 0.7));
    float smoke = smoothstep(0.08, 0.6, brushField + (fbm(p * 0.03 + uSeed) - 0.5) * 0.3 * release);
    float brushAlpha = mix(smoothstep(0.45, 0.55, brushField), smoke, release) * (1.0 - smoothstep(0.45, 1.0, release));
    vec3 brushColor = mix(mix(uBrushColor, uBrushInked, floodAlpha), uInk, release * 0.6);
    // The seal takes its paste from the centre of each stroke outward, the
    // front of colour feeling its way to the outline before it settles.
    float gather = smoothstep(0.28, 0.95, morph);
    vec2 at = p / uSize;
    at.y = 1.0 - at.y;
    vec4 sealField = texture2D(uSeal, at);
    float outline = smoothstep(0.42, 0.58, level(sealField, 0.5 * (1.0 - gather)));
    float depth = level(sealField, 2.2) + (fbm(p * 0.045 + uSeed) - 0.5) * 0.35;
    float sweep = 0.62 - gather * 0.9;
    float sealAlpha = outline * smoothstep(sweep, sweep + 0.1, depth);
    // The seal is a stamp: the paste misses a few fibres of the paper. The
    // fibres drop out as the seal condenses, not only once the turn has ended.
    float stamp = smoothstep(0.66, 0.74, fbm(p * 0.11 + uSeed * 5.0));
    sealAlpha *= 1.0 - stamp * 0.5 * smoothstep(0.02, 0.3, gather);

    vec3 color = mix(mix(ink, brushColor, brushAlpha), uSealColor, sealAlpha);
    float alpha = max(max(floodAlpha, brushAlpha), sealAlpha);
    gl_FragColor = vec4(color * alpha, alpha);
  }
`;

function cssColor(probe: HTMLElement, value: string) {
  probe.style.color = "";
  probe.style.color = value;
  // Taken as-is: the shader writes these values straight to the canvas.
  return new Color().setStyle(getComputedStyle(probe).color, LinearSRGBColorSpace);
}

/** Rasterises a glyph group's outlines in tile pixels, blurred into four channels. */
function glyphTexture(group: SVGGElement, tile: DOMRect, width: number, height: number, scale: number) {
  const matrix = group.getScreenCTM();
  const data = new Uint8Array(width * height * 4);
  if (!matrix) return new DataTexture(data, width, height, RGBAFormat, UnsignedByteType);
  const paths = Array.from(group.querySelectorAll("path"), (path) => new Path2D(path.getAttribute("d") ?? ""));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return new DataTexture(data, width, height, RGBAFormat, UnsignedByteType);
  context.filter = "blur(1px)";
  const filters = context.filter === "blur(1px)";
  blurLevels.forEach((blur, channel) => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.filter = "none";
    context.clearRect(0, 0, width, height);
    if (filters && blur) context.filter = `blur(${(blur * scale).toFixed(1)}px)`;
    context.setTransform(
      matrix.a * scale,
      matrix.b * scale,
      matrix.c * scale,
      matrix.d * scale,
      (matrix.e - tile.left) * scale,
      (matrix.f - tile.top) * scale,
    );
    context.fillStyle = "#000";
    for (const path of paths) context.fill(path);
    // Without canvas filters, a down- and up-scale pass stands in for the blur.
    if (!filters && blur) {
      const step = Math.max(1, Math.round(blur * scale * 0.5));
      const small = document.createElement("canvas");
      small.width = Math.max(1, Math.round(width / step));
      small.height = Math.max(1, Math.round(height / step));
      small.getContext("2d")?.drawImage(canvas, 0, 0, small.width, small.height);
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, width, height);
      context.imageSmoothingQuality = "high";
      context.drawImage(small, 0, 0, width, height);
    }
    const pixels = context.getImageData(0, 0, width, height).data;
    // Flip rows so texture v runs upwards like the plane's uv.
    for (let y = 0; y < height; y++) {
      const source = y * width * 4;
      const target = (height - 1 - y) * width * 4;
      for (let x = 0; x < width; x++) data[target + x * 4 + channel] = pixels[source + x * 4 + 3];
    }
  });
  const texture = new DataTexture(data, width, height, RGBAFormat, UnsignedByteType);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Creates the WebGL ink layer for one hub tile, or null when WebGL is unavailable. */
export function createInkStage({ tile, brush, seal }: StageParts): InkStage | null {
  const canvas = document.createElement("canvas");
  canvas.className = "hub-ink-gl";
  canvas.setAttribute("aria-hidden", "true");
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: false });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  const probe = document.createElement("span");
  probe.hidden = true;
  tile.prepend(canvas);
  tile.append(probe);

  const uniforms = {
    uSize: { value: new Vector2(1, 1) },
    uOrigin: { value: new Vector2() },
    uReach: { value: 1 },
    uFlood: { value: 0 },
    uCount: { value: 1 },
    uCenters: { value: new Array<number>(maxChars).fill(0) },
    uMorphs: { value: new Array<number>(maxChars).fill(0) },
    uSeed: { value: Math.random() * 40 },
    uBrush: { value: null as DataTexture | null },
    uSeal: { value: null as DataTexture | null },
    uInk: { value: new Color() },
    uInkDeep: { value: new Color() },
    uBrushColor: { value: new Color() },
    uBrushInked: { value: new Color() },
    uSealColor: { value: new Color() },
  };
  const material = new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms, blending: NoBlending });
  const geometry = new PlaneGeometry(2, 2);
  const scene = new Scene();
  scene.add(new Mesh(geometry, material));
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let layout = "";

  return {
    prepare(origin, reach) {
      const box = tile.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(box.width * scale));
      const height = Math.max(1, Math.round(box.height * scale));
      // Glyph rasters only change with the tile's size and the mark's placement.
      const key = `${width}x${height}:${brush.getScreenCTM()?.toString()}:${box.left - (brush.getScreenCTM()?.e ?? 0)}`;
      if (key !== layout) {
        layout = key;
        renderer.setPixelRatio(scale);
        renderer.setSize(box.width, box.height, false);
        uniforms.uBrush.value?.dispose();
        uniforms.uSeal.value?.dispose();
        uniforms.uBrush.value = glyphTexture(brush, box, width, height, scale);
        uniforms.uSeal.value = glyphTexture(seal, box, width, height, scale);
      }
      uniforms.uSize.value.set(box.width, box.height);
      uniforms.uOrigin.value.set(origin.x, origin.y);
      uniforms.uReach.value = reach;
      // Where each character sits, so the ink can reach them one at a time.
      const marks = Array.from(brush.querySelectorAll("path"), (path) => path.getBoundingClientRect()).slice(0, maxChars);
      const centres = marks.map((mark) => (mark.left + mark.right) / 2 - box.left);
      uniforms.uCount.value = Math.max(1, marks.length);
      uniforms.uCenters.value = Array.from({ length: maxChars }, (_, index) => centres[Math.min(index, centres.length - 1)] ?? 0);
      const distances = marks.map((mark) =>
        Math.hypot(
          Math.max(mark.left - box.left - origin.x, 0, origin.x - (mark.right - box.left)),
          Math.max(mark.top - box.top - origin.y, 0, origin.y - (mark.bottom - box.top)),
        ),
      );
      uniforms.uSeed.value = Math.random() * 40;
      const style = getComputedStyle(tile);
      const read = (name: string) => cssColor(probe, style.getPropertyValue(name).trim() || "transparent");
      uniforms.uInk.value = read("--hub-flood");
      uniforms.uInkDeep.value = read("--hub-flood-deep");
      uniforms.uBrushColor.value = read("--hub-brush");
      uniforms.uBrushInked.value = read("--hub-brush-inked");
      uniforms.uSealColor.value = read("--hub-seal");
      return distances.length ? distances : [0];
    },
    render({ flood, morph }) {
      uniforms.uFlood.value = flood;
      uniforms.uMorphs.value = Array.from({ length: maxChars }, (_, index) => morph[Math.min(index, morph.length - 1)] ?? 0);
      renderer.render(scene, camera);
    },
    dispose() {
      uniforms.uBrush.value?.dispose();
      uniforms.uSeal.value?.dispose();
      material.dispose();
      geometry.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      probe.remove();
    },
  };
}
