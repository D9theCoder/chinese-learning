/**
 * A chapter's painted backdrop behind its levels, shadow duels and boss: the
 * square painting laid over the sky to cover the screen, with a slow breath
 * and a few drifting motes while motion is allowed. Drawn by three.js in the
 * stage's canvas; it stands in for the 3D lesson street (`street.ts`).
 */
import type { Rgb } from "../biomes";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LinearMipmapLinearFilter,
  Mesh,
  NormalBlending,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  type Texture,
  type WebGLRenderer,
} from "three";

export type BackdropLayer = {
  /** The painting that should show, or null to fade it away. */
  show(url: string | null, mote: Rgb): void;
  step(dt: number): boolean;
  draw(time: number): void;
  settle(): void;
  setMotion(allowed: boolean): void;
  resize(width: number, height: number): void;
  restore(): void;
  active(): boolean;
  dispose(): void;
};

/** Where the view is centred on the painting, from its top: a wide screen keeps more of the ground. */
const FOCUS_WIDE = 0.55;

/**
 * Which part of the square painting a `width` by `height` screen shows, as the
 * fraction of the painting across and down, and where its centre sits (from the
 * painting's top). The painting always covers the screen.
 */
export function coverOf(width: number, height: number) {
  const aspect = width / Math.max(1, height);
  const across = Math.min(1, aspect);
  const down = Math.min(1, 1 / aspect);
  // The centre stays far enough from the edges that nothing outside the painting shows.
  const centre = Math.min(1 - down / 2, Math.max(down / 2, FOCUS_WIDE));
  return { across, down, centre };
}

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform vec2 uSpan;
uniform float uCentre;
uniform float uAlpha;
uniform float uTime;
uniform float uMotes;
uniform vec2 uRes;
uniform vec3 uMote;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

void main() {
  // A slow breath: the painting grows and settles by under two percent.
  float breath = 1.0 - 0.009 * (1.0 - cos(uTime * 0.26));
  vec2 uv = vec2(0.5 + (vUv.x - 0.5) * uSpan.x * breath, (1.0 - uCentre) + (vUv.y - 0.5) * uSpan.y * breath);
  vec3 col = texture2D(uMap, uv).rgb;
  // The top darkens behind the header, the very bottom behind the buttons.
  col *= 1.0 - 0.42 * smoothstep(0.72, 1.0, vUv.y) - 0.22 * smoothstep(0.2, 0.0, vUv.y);

  // Motes: one to a cell at most, rising and swaying; none at rest.
  if (uMotes > 0.0) {
    vec2 p = vUv * uRes / 96.0;
    p.y -= uTime * 0.16;
    vec2 cell = floor(p);
    float seed = hash(cell);
    if (seed > 0.86) {
      vec2 at = vec2(0.5 + 0.3 * sin(uTime * 0.6 + seed * 20.0), 0.2 + 0.6 * hash(cell + 7.0));
      float d = length((fract(p) - at) * 96.0);
      float glow = exp(-d * d / 7.0) * (0.55 + 0.45 * sin(uTime * 1.7 + seed * 40.0));
      col += uMote * glow * uMotes * smoothstep(0.05, 0.3, vUv.y) * smoothstep(0.95, 0.7, vUv.y);
    }
  }
  gl_FragColor = vec4(col, uAlpha);
  #include <colorspace_fragment>
}
`;

export function createBackdrop(renderer: WebGLRenderer, onChange: () => void): BackdropLayer {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const uniforms = {
    uMap: { value: null as Texture | null },
    uSpan: { value: new Vector2(1, 1) },
    uCentre: { value: FOCUS_WIDE },
    uAlpha: { value: 0 },
    uTime: { value: 0 },
    uMotes: { value: 0 },
    uRes: { value: new Vector2(1, 1) },
    uMote: { value: new Color("#ffd27a") },
  };
  const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, blending: NormalBlending, depthTest: false, depthWrite: false });
  const scene = new Scene();
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const loader = new TextureLoader();
  /** The painting asked for, and the one on screen. */
  let wanted: string | null = null;
  let held: { url: string; texture: Texture } | null = null;
  let loading: string | null = null;
  let failed: string | null = null;
  let alpha = 0;
  let motion = true;
  let disposed = false;

  const fetchWanted = () => {
    const url = wanted;
    if (!url || url === held?.url || url === loading || url === failed) return;
    loading = url;
    loader.load(
      url,
      (texture) => {
        if (loading === url) loading = null;
        if (disposed || wanted !== url) return texture.dispose();
        texture.colorSpace = SRGBColorSpace;
        texture.minFilter = LinearMipmapLinearFilter;
        texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        held?.texture.dispose();
        held = { url, texture };
        uniforms.uMap.value = texture;
        alpha = motion ? 0 : 1;
        onChange();
      },
      undefined,
      () => {
        if (loading === url) loading = null;
        // The sky stays; the painting is not asked for again this session.
        failed = url;
      },
    );
  };

  const target = () => (held && wanted === held.url ? 1 : 0);

  return {
    show(url, mote) {
      wanted = url;
      if (url) uniforms.uMote.value.setRGB(mote[0], mote[1], mote[2], SRGBColorSpace);
      fetchWanted();
    },
    step(dt) {
      const goal = target();
      if (alpha === goal) return false;
      alpha = motion ? (goal > alpha ? Math.min(goal, alpha + dt * 2.2) : Math.max(goal, alpha - dt * 4)) : goal;
      return true;
    },
    draw(time) {
      if (!held || alpha <= 0) return;
      uniforms.uAlpha.value = alpha;
      uniforms.uTime.value = time;
      uniforms.uMotes.value = time > 0 ? 0.8 : 0;
      renderer.render(scene, camera);
    },
    settle() {
      alpha = target();
    },
    setMotion(allowed) {
      motion = allowed;
    },
    resize(width, height) {
      const { across, down, centre } = coverOf(width, height);
      uniforms.uSpan.value.set(across, down);
      uniforms.uCentre.value = centre;
      uniforms.uRes.value.set(width, height);
    },
    restore() {
      if (held) held.texture.needsUpdate = true;
    },
    active: () => Boolean(wanted) || alpha > 0,
    dispose() {
      disposed = true;
      held?.texture.dispose();
      held = null;
      geometry.dispose();
      material.dispose();
    },
  };
}
