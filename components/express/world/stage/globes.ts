import {
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  Matrix4,
  Mesh,
  NormalBlending,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  TextureLoader,
  Vector3,
  type Texture,
  type WebGLRenderer,
} from "three";
import { globeFor, type GlobeLook } from "./biomes";
import { currentAnchors, type AnchorSpec } from "./planet-anchors";

/**
 * The planets as 3D globes, painted by the world stage over its sky at the
 * boxes of the screen's planet anchors. Each globe is one screen-facing quad
 * whose shader traces a lit sphere analytically: a clean limb at any size, the
 * atmosphere glowing past it, clouds, night lights and a ring with real
 * front and back. The same planet moving between screens (star chart to
 * landing) glides from its old box to its new one; others fade in and out.
 */

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform float uExtent;
uniform float uRadiusPx;
uniform float uSpin;
uniform float uTime;
uniform float uLocked;
uniform float uAlpha;
uniform float uClouds;
uniform float uLights;
uniform vec3 uAtmos;
uniform vec3 uLight;
uniform mat3 uOrient;
uniform vec3 uRingN;
uniform vec4 uRing;
uniform vec3 uRingColor;
uniform float uLanterns;
varying vec2 vUv;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm3(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amp * noise3(p);
    p = p * 2.03 + 17.1;
    amp *= 0.5;
  }
  return sum;
}
vec3 spinY(vec3 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z);
}

void main() {
  vec2 p = (vUv * 2.0 - 1.0) * uExtent;
  float r = length(p);
  float aa = 1.25 / max(uRadiusPx, 1.0);
  float disc = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r);
  vec3 L = normalize(uLight);

  // The sphere's surface under this pixel, turned into the planet's frame.
  float z = sqrt(max(0.0, 1.0 - min(r * r, 1.0)));
  vec3 n = vec3(p / max(r, 1.0), z);
  vec3 body = uOrient * n;
  vec3 q = spinY(body, uSpin);
  vec2 uv = vec2(atan(q.z, q.x) / 6.2831853 + 0.5, asin(clamp(q.y, -1.0, 1.0)) / 3.1415927 + 0.5);
  // Mip selection without a seam where the longitude wraps.
  vec2 dx = dFdx(uv);
  vec2 dy = dFdy(uv);
  float u2 = fract(uv.x + 0.5);
  float dx2 = dFdx(u2);
  float dy2 = dFdy(u2);
  if (abs(dx2) < abs(dx.x)) dx.x = dx2;
  if (abs(dy2) < abs(dy.x)) dy.x = dy2;
  vec3 albedo = textureGrad(uMap, uv, dx, dy).rgb;

  // Painterly light: a soft terminator with a faint two-tone step.
  float ndl = dot(n, L);
  float day = smoothstep(-0.2, 0.55, ndl);
  float band = smoothstep(0.02, 0.1, ndl);
  float light = mix(day, band, 0.22);
  float ambient = mix(0.06, 0.2, uLocked);
  vec3 col = albedo * (ambient + 1.02 * light);

  // Clouds drift a little faster than the ground.
  vec3 cq = spinY(body, uSpin * 1.3 + 0.7);
  float cloud = smoothstep(0.47, 0.72, fbm3(cq * 3.1 + vec3(0.0, uTime * 0.012, 0.0))) * uClouds;
  col = mix(col, vec3(0.98, 0.97, 0.94) * (ambient + 1.05 * light), cloud * 0.85);

  // Warm lights in the towns on the night side.
  float night = 1.0 - smoothstep(-0.3, 0.08, ndl);
  float towns = smoothstep(0.54, 0.7, fbm3(q * 4.6 + 3.1));
  vec2 cell = uv * vec2(240.0, 120.0);
  float seed = hash13(vec3(floor(cell), 7.0));
  float spark = step(0.86, seed) * (1.0 - smoothstep(0.12, 0.42, length(fract(cell) - 0.5)));
  float flicker = 0.75 + 0.25 * sin(uTime * 2.1 + seed * 40.0);
  col += vec3(1.0, 0.66, 0.3) * spark * towns * night * flicker * uLights * (1.0 - cloud) * (1.0 - uLocked * 0.6);

  // Atmosphere: brightest on the lit limb.
  float fres = pow(1.0 - z, 2.4);
  col += uAtmos * fres * (0.1 + 0.85 * smoothstep(-0.35, 0.6, ndl));

  // A planet still to come sits in eclipse, desaturated but recognisable.
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(lum) * vec3(0.8, 0.86, 1.0), 0.5 * uLocked);

  // Halo past the limb, on the lit side.
  vec2 rimDir = p / max(r, 1e-4);
  float litRim = smoothstep(-0.55, 0.7, dot(rimDir, normalize(L.xy + 1e-4)) * length(L.xy) + L.z * 0.35);
  float haloA = exp(-max(r - 1.0, 0.0) * 7.0) * (0.12 + 0.55 * litRim) * (1.0 - 0.5 * uLocked) * (1.0 - disc);
  vec4 acc = vec4(uAtmos * haloA, haloA);
  acc = vec4(col, 1.0) * disc + acc * (1.0 - disc);

  // The ring: where this pixel's ray meets the equatorial plane.
  if (uRing.z > 0.0) {
    float nz = abs(uRingN.z) > 0.03 ? uRingN.z : 0.03 * sign(uRingN.z + 1e-4);
    float t = -(p.x * uRingN.x + p.y * uRingN.y) / nz;
    vec3 P = vec3(p, t);
    float rr = length(P);
    float edge = aa * 2.5;
    float inBand = smoothstep(uRing.x, uRing.x + edge, rr) * (1.0 - smoothstep(uRing.y - edge, uRing.y, rr));
    float zFront = sqrt(max(0.0, 1.0 - r * r));
    float visible = r >= 1.0 ? 1.0 : smoothstep(zFront - 0.02, zFront + 0.02, t);
    // The planet's shadow falls across the far side of the ring.
    float along = dot(P, L);
    float miss = sqrt(max(0.0, dot(P, P) - along * along));
    float shade = along < 0.0 ? mix(0.3, 1.0, smoothstep(0.95, 1.05, miss)) : 1.0;
    // Fine bands with gaps between them, smoothed away where they would alias.
    float bandPhase = rr * 95.0;
    float fine = smoothstep(0.15, 0.75, 0.5 + 0.5 * sin(bandPhase) * sin(rr * 31.0 + 1.3));
    float detail = clamp(1.0 - fwidth(bandPhase) / 3.1415927, 0.0, 1.0);
    float grooves = mix(0.55, fine, detail);
    vec3 ringCol = uRingColor * (0.75 + 0.35 * grooves) * shade * (0.55 + 0.45 * (1.0 - uLocked));
    float ringA = inBand * visible * uRing.z * (0.25 + 0.75 * grooves);
    // Lanterns strung around the middle of the ring.
    if (uLanterns > 0.0) {
      vec3 e1 = normalize(cross(uRingN, vec3(0.0, 0.0, 1.0)) + vec3(1e-4, 0.0, 0.0));
      vec3 e2 = cross(uRingN, e1);
      float angle = atan(dot(P, e2), dot(P, e1));
      float slots = 96.0;
      float mid = (uRing.x + uRing.y) * 0.5;
      float slot = fract(angle / 6.2831853 * slots + uTime * 0.01);
      vec2 local = vec2(rr - mid, (slot - 0.5) * 6.2831853 * mid / slots);
      float d = length(local);
      float bulb = 1.0 - smoothstep(0.008, 0.016, d);
      float glow = exp(-d * 75.0) * 0.55;
      float lit = (bulb + glow) * visible * step(abs(rr - mid), 0.2) * shade * (1.0 - uLocked);
      ringCol = mix(ringCol, vec3(1.0, 0.78, 0.42), clamp(lit, 0.0, 1.0));
      ringA = max(ringA, clamp(lit, 0.0, 1.0));
    }
    acc = vec4(ringCol, 1.0) * ringA + acc * (1.0 - ringA);
  }

  gl_FragColor = vec4(acc.rgb / max(acc.a, 1e-4), acc.a * uAlpha);
}
`;

/** The quad reaches this many planet radii from the centre: halo and ring. */
const EXTENT = 1.95;
/** Light from the upper left and in front; a locked planet is lit from behind. */
const SUN = new Vector3(-0.55, 0.45, 0.7).normalize();
const ECLIPSE = new Vector3(-0.92, 0.3, -0.42).normalize();
const DUSK = new Vector3(0.86, 0.42, 0.28).normalize();
/** Above this many device pixels across, a globe uses its large map. */
const DETAIL_PX = 520;
/** Longest a planet glides between screens before it settles on its new box. */
const GLIDE_SECONDS = 1.2;

type Box = { x: number; y: number; r: number };
type Globe = {
  planetId: string;
  look: GlobeLook;
  element: HTMLElement | null;
  spec: AnchorSpec;
  mesh: Mesh;
  material: ShaderMaterial;
  at: Box;
  to: Box;
  alpha: number;
  /** Seconds since the globe lost its anchor (null while anchored). */
  orphaned: number | null;
  /**
   * Seconds left of a hand-off glide. A planet that changes screens eases
   * from its old box to its new one; otherwise it sits exactly on its anchor,
   * so it scrolls and zooms with the page without trailing behind.
   */
  glide: number;
  /**
   * Whether the globe's last anchor left with its screen (removed from the
   * page or unregistered), as opposed to being hidden by layout (the star
   * chart's phone and desktop compositions swapping at the breakpoint). Only a
   * real hand-off glides.
   */
  handoff: boolean;
  phase: number;
  locked: number;
  /** The light turns between the chart's sun and a hero's dusk as the planet glides. */
  light: Vector3;
  lightEase: number;
};

const phaseOf = (planetId: string) => {
  let h = 0;
  for (const char of planetId) h = (h * 31 + char.charCodeAt(0)) % 997;
  return (h / 997) * Math.PI * 2;
};

export type GlobeLayer = {
  /** Reads every anchor's box; true when a globe appeared, left or moved. */
  measure(): boolean;
  /** Advances glides and fades; true while anything is still moving. */
  step(dt: number): boolean;
  /** Paints the globes over whatever the canvas holds. */
  draw(time: number): void;
  /** Ends every glide and fade at once (frozen clock, motion off). */
  settle(): void;
  /** With motion off a planet changes place at once instead of gliding. */
  setMotion(allowed: boolean): void;
  resize(width: number, height: number, dpr: number): void;
  /** True while there are globes to paint or anchors to watch. */
  active(): boolean;
  restore(): void;
  dispose(): void;
};

export function createGlobeLayer(renderer: WebGLRenderer, canvas: HTMLCanvasElement, onTexture: () => void): GlobeLayer {
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 1, 0, -10, 10);
  const geometry = new PlaneGeometry(1, 1);
  const loader = new TextureLoader();
  const textures = new Map<string, Texture | null>();
  const globes: Globe[] = [];
  let width = 1;
  let height = 1;
  let dpr = 1;
  let disposed = false;
  let motion = true;

  /** The map for a globe of this size, loading the large one on demand. */
  const mapFor = (look: GlobeLook, radiusPx: number) => {
    const wantLarge = look.map.lg && radiusPx * 2 > DETAIL_PX;
    const url = wantLarge ? look.map.lg! : look.map.sm;
    const ready = textures.get(url);
    if (ready) return ready;
    if (!textures.has(url)) {
      textures.set(url, null);
      loader.load(url, (texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }
        texture.wrapS = RepeatWrapping;
        texture.minFilter = LinearMipmapLinearFilter;
        texture.magFilter = LinearFilter;
        texture.anisotropy = 4;
        textures.set(url, texture);
        onTexture();
      });
    }
    return wantLarge ? (textures.get(look.map.sm) ?? null) : null;
  };

  const create = (element: HTMLElement | null, spec: AnchorSpec, box: Box): Globe => {
    const look = globeFor(spec.planetId);
    const orient = new Matrix4().makeRotationX(0.32).multiply(new Matrix4().makeRotationZ(look.tilt));
    const ring = look.ring;
    const material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      blending: NormalBlending,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uMap: { value: null },
        uExtent: { value: EXTENT },
        uRadiusPx: { value: 1 },
        uSpin: { value: 0 },
        uTime: { value: 0 },
        uLocked: { value: spec.locked ? 1 : 0 },
        uAlpha: { value: 0 },
        uClouds: { value: look.clouds },
        uLights: { value: look.lights },
        uAtmos: { value: new Vector3(...look.atmosphere) },
        uLight: { value: SUN.clone() },
        uOrient: { value: new Matrix3().setFromMatrix4(orient).transpose() },
        uRingN: { value: new Vector3(0, 1, 0).applyMatrix4(orient).normalize() },
        uRing: { value: ring ? [ring.inner, ring.outer, ring.opacity, 0] : [0, 0, 0, 0] },
        uRingColor: { value: new Vector3(...(ring?.color ?? [0, 0, 0])) },
        uLanterns: { value: ring?.lanterns ? 1 : 0 },
      },
    });
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const globe: Globe = {
      planetId: spec.planetId,
      look,
      element,
      spec,
      mesh,
      material,
      at: { ...box },
      to: { ...box },
      alpha: 0,
      orphaned: null,
      glide: 0,
      handoff: false,
      phase: phaseOf(spec.planetId),
      locked: spec.locked ? 1 : 0,
      light: (spec.hero ? DUSK : SUN).clone(),
      lightEase: 1,
    };
    globes.push(globe);
    return globe;
  };

  const remove = (globe: Globe) => {
    scene.remove(globe.mesh);
    globe.material.dispose();
    globes.splice(globes.indexOf(globe), 1);
  };

  const boxOf = (element: HTMLElement, origin: DOMRect): Box | null => {
    const rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return null;
    return {
      x: rect.left + rect.width / 2 - origin.left,
      y: rect.top + rect.height / 2 - origin.top,
      r: Math.min(rect.width, rect.height) / 2,
    };
  };

  return {
    measure() {
      const origin = canvas.getBoundingClientRect();
      let changed = false;
      const visible: { element: HTMLElement; spec: AnchorSpec; box: Box }[] = [];
      const anchors = currentAnchors();
      for (const [element, spec] of anchors) {
        const box = boxOf(element, origin);
        if (box) visible.push({ element, spec, box });
      }
      // Let go of the anchors that left first, so a planet leaving one screen
      // and arriving on the next in the same frame glides instead of doubling.
      const seen = new Set(visible.map((anchor) => anchor.element));
      for (const globe of globes) {
        if (globe.element && !seen.has(globe.element)) {
          globe.handoff = !globe.element.isConnected || !anchors.has(globe.element);
          globe.element = null;
          globe.orphaned = 0;
          changed = true;
        }
      }
      for (const { element, spec, box } of visible) {
        let globe = globes.find((candidate) => candidate.element === element);
        if (!globe) {
          // The same planet leaving another screen glides here instead of popping.
          const leaving = globes.find((candidate) => candidate.element === null && candidate.planetId === spec.planetId);
          if (leaving) {
            leaving.element = element;
            leaving.orphaned = null;
            leaving.glide = leaving.handoff ? GLIDE_SECONDS : 0;
            leaving.lightEase = 0.02;
            globe = leaving;
          } else {
            globe = create(element, spec, box);
          }
          changed = true;
        }
        if (globe.spec !== spec) {
          globe.spec = spec;
          changed = true;
        }
        if (Math.abs(globe.to.x - box.x) > 0.25 || Math.abs(globe.to.y - box.y) > 0.25 || Math.abs(globe.to.r - box.r) > 0.25) {
          globe.to = box;
          changed = true;
        }
      }
      return changed;
    },
    step(dt) {
      let moving = false;
      const glide = motion ? 1 - Math.exp(-dt * 5) : 1;
      for (const globe of [...globes]) {
        if (globe.orphaned !== null) {
          globe.orphaned += dt;
          globe.alpha = motion ? Math.max(0, globe.alpha - dt * 3.5) : 0;
          // Wait a moment for the planet to reappear on the next screen.
          if (globe.alpha === 0 && globe.orphaned > 1.2) {
            remove(globe);
            continue;
          }
          moving = true;
          continue;
        }
        const wantAlpha = globe.spec.hidden ? 0 : 1;
        // With motion off a planet appears and leaves at once.
        if (!motion) globe.alpha = wantAlpha;
        if (globe.alpha !== wantAlpha) {
          const next = globe.alpha + Math.sign(wantAlpha - globe.alpha) * dt * 3;
          globe.alpha = wantAlpha > globe.alpha ? Math.min(wantAlpha, next) : Math.max(wantAlpha, next);
          moving = true;
        }
        const wantLocked = globe.spec.locked ? 1 : 0;
        if (globe.locked !== wantLocked) {
          globe.locked += (wantLocked - globe.locked) * glide;
          if (Math.abs(globe.locked - wantLocked) < 0.01) globe.locked = wantLocked;
          moving = true;
        }
        if (globe.glide > 0 && motion) {
          globe.glide = Math.max(0, globe.glide - dt);
          let settled = true;
          for (const key of ["x", "y", "r"] as const) {
            const gap = globe.to[key] - globe.at[key];
            if (Math.abs(gap) < 0.25) globe.at[key] = globe.to[key];
            else {
              globe.at[key] += gap * glide;
              settled = false;
            }
          }
          if (settled) globe.glide = 0;
          // The glide ends on the box exactly, however far it had left to go.
          if (globe.glide === 0) globe.at = { ...globe.to };
          moving = true;
        } else if (globe.at.x !== globe.to.x || globe.at.y !== globe.to.y || globe.at.r !== globe.to.r) {
          globe.glide = 0;
          globe.at = { ...globe.to };
          moving = true;
        }
      }
      return moving;
    },
    draw(time) {
      if (!globes.length) return;
      // Smaller globes first, so a hero planet passes in front of the rest.
      const order = [...globes].sort((a, b) => a.at.r - b.at.r);
      order.forEach((globe, index) => {
        const { at } = globe;
        const radiusPx = at.r * dpr;
        const map = mapFor(globe.look, radiusPx);
        const visible = map && globe.alpha > 0.001 && at.r > 0.5;
        globe.mesh.visible = Boolean(visible);
        if (!visible) return;
        const uniforms = globe.material.uniforms;
        uniforms.uMap.value = map;
        uniforms.uRadiusPx.value = radiusPx;
        uniforms.uTime.value = time;
        // A slow turn; planets still to come barely move.
        uniforms.uSpin.value = globe.phase + time * (0.035 - 0.025 * globe.locked);
        uniforms.uLocked.value = globe.locked;
        // Behind a landing's path the ring stays quiet.
        (uniforms.uRing.value as number[])[2] = (globe.look.ring?.opacity ?? 0) * (globe.spec.hero ? 0.6 : 1);
        uniforms.uAlpha.value = globe.alpha;
        globe.light.lerp(globe.spec.hero ? DUSK : SUN, motion ? globe.lightEase : 1);
        globe.lightEase = Math.min(1, globe.lightEase + 0.08);
        (uniforms.uLight.value as Vector3).copy(globe.light).lerp(ECLIPSE, globe.locked).normalize();
        globe.mesh.position.set(at.x, height - at.y, 0);
        const size = at.r * 2 * EXTENT;
        globe.mesh.scale.set(size, size, 1);
        globe.mesh.renderOrder = index;
      });
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = autoClear;
    },
    settle() {
      for (const globe of [...globes]) {
        if (globe.orphaned !== null) {
          remove(globe);
          continue;
        }
        globe.at = { ...globe.to };
        globe.glide = 0;
        globe.light.copy(globe.spec.hero ? DUSK : SUN);
        globe.alpha = globe.spec.hidden ? 0 : 1;
        globe.locked = globe.spec.locked ? 1 : 0;
      }
    },
    setMotion(allowed) {
      motion = allowed;
    },
    resize(w, h, ratio) {
      width = w;
      height = h;
      dpr = ratio;
      camera.left = 0;
      camera.right = width;
      camera.top = height;
      camera.bottom = 0;
      camera.updateProjectionMatrix();
    },
    active() {
      return globes.length > 0 || currentAnchors().size > 0;
    },
    restore() {
      for (const [url, texture] of textures) {
        if (texture) texture.needsUpdate = true;
        else textures.delete(url);
      }
    },
    dispose() {
      disposed = true;
      for (const globe of [...globes]) remove(globe);
      for (const texture of textures.values()) texture?.dispose();
      geometry.dispose();
    },
  };
}
