import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  NormalBlending,
  OrthographicCamera,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import type { GeChanExpression } from "@/lib/express/world/ge-chan-pose";
import { animateGeChan, rigGeChan, setGeChanExpression, type GeChanRig } from "./ge-chan-rig";
import { loadModel } from "./kit";
import { currentFigureAnchors, setFigurePainted, type FigureAnchorSpec } from "./planet-anchors";

/**
 * Generalized live 3D figure layer for the world stage (starting with Ge-chan
 * on LevelClear and the practice mascot beside the question). Renders the model
 * into a small multisampled target sized to the active anchor's box and
 * composites it onto the single world-stage canvas, keeping the still visible
 * until the box is painted.
 */
export type FigureBox = { x: number; y: number; w: number; h: number };

export type FigureLayer = {
  /** Reads the active anchor's box and spec; true when the picture must be redrawn. */
  measure(): boolean;
  draw(time: number, options: { animated: boolean; deterministic: boolean }): void;
  resize(width: number, height: number, dpr: number): void;
  restore(): void;
  /** True while any figure anchor is mounted, so layout/scroll shifts stay tracked. */
  active(): boolean;
  /** True while a 3D figure is painted, so its live animation clock can advance. */
  showing(): boolean;
  /** The painted rectangle in CSS px from the canvas's top left, or null. */
  box(): FigureBox | null;
  /** The context is lost: the screen shows the still until a draw lands again. */
  lost(): void;
  dispose(): void;
};

const CAST_MODELS: Readonly<Record<FigureAnchorSpec["castId"], string>> = {
  "ge-chan": "/world/models/ge-chan.glb",
};

const COMPOSITE_VERTEX = /* glsl */ `
uniform vec4 uRect;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(mix(uRect.xy, uRect.zw, uv), 0.0, 1.0);
}
`;

/** The figure's box over the sky/street, in sRGB. */
const COMPOSITE_FRAGMENT = /* glsl */ `
uniform sampler2D uScene;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uScene, vUv);
  gl_FragColor = vec4(c.rgb / max(c.a, 1e-4), c.a);
  #include <colorspace_fragment>
}
`;

function expressionOf(spec: FigureAnchorSpec): GeChanExpression {
  return {
    clip: spec.clip,
    eyes: spec.eyes,
    mouth: spec.mouth,
    blink: spec.blink,
    talk: spec.talk,
  };
}

type Built = {
  castId: FigureAnchorSpec["castId"];
  holder: Group;
  rig: GeChanRig;
  disposables: { dispose(): void }[];
};

export function createFigureLayer(
  renderer: WebGLRenderer,
  canvas: HTMLCanvasElement,
  onChange: () => void,
): FigureLayer {
  const target = new WebGLRenderTarget(2, 2, { samples: 4, colorSpace: SRGBColorSpace });
  const scene = new Scene();
  // Framed for Ge-chan's full standing height (0..1.186, up to ~1.28 on cheer bounce)
  // with generous side margin for her calligraphy brush and raised cheering arms.
  const camera = new PerspectiveCamera(26, 303 / 520, 0.1, 30);
  camera.position.set(0, 0.68, 3.22);
  camera.lookAt(0, 0.60, 0);

  scene.add(new HemisphereLight(new Color("#d8e6ff"), new Color("#5c4c48"), 1.25));
  const key = new DirectionalLight(new Color("#fff8ee"), 1.45);
  key.position.set(-1.8, 2.8, 3.6);
  scene.add(key);
  const fill = new DirectionalLight(new Color("#dcebff"), 0.65);
  fill.position.set(2.4, 1.4, 2.6);
  scene.add(fill);
  const rim = new DirectionalLight(new Color("#ffd27a"), 1.75);
  rim.position.set(1.8, 2.2, -2.8);
  scene.add(rim);

  const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new BufferGeometry();
  quad.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
  quad.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const compositeUniforms = {
    uScene: { value: target.texture },
    uRect: { value: [-1, -1, 1, 1] as number[] },
  };
  const composite = new ShaderMaterial({
    vertexShader: COMPOSITE_VERTEX,
    fragmentShader: COMPOSITE_FRAGMENT,
    uniforms: compositeUniforms,
    transparent: true,
    blending: NormalBlending,
    depthTest: false,
    depthWrite: false,
  });
  const compositeScene = new Scene();
  const compositeMesh = new Mesh(quad, composite);
  compositeMesh.frustumCulled = false;
  compositeScene.add(compositeMesh);

  let dpr = 1;
  let disposed = false;
  let built: Built | null = null;
  let building: FigureAnchorSpec["castId"] | null = null;
  const failed = new Set<string>();
  let anchor: { element: HTMLElement; spec: FigureAnchorSpec; x: number; y: number; w: number; h: number } | null = null;
  let lastBox = "";
  let lastSpec = "";
  let painted: HTMLElement | null = null;

  const markPainted = (element: HTMLElement | null) => {
    if (painted === element) return;
    if (painted) setFigurePainted(painted, false);
    painted = element;
    if (element) setFigurePainted(element, true);
  };

  const teardown = (old: Built) => {
    scene.remove(old.holder);
    for (const item of old.disposables) item.dispose();
  };

  const build = async (spec: FigureAnchorSpec) => {
    const url = CAST_MODELS[spec.castId];
    if (!url) return;
    building = spec.castId;
    let model: GLTF;
    try {
      model = await loadModel(url);
    } catch {
      if (building === spec.castId) building = null;
      failed.add(spec.castId);
      onChange();
      return;
    }
    if (disposed || building !== spec.castId) return;
    building = null;
    const disposables: { dispose(): void }[] = [];
    const rig = rigGeChan(model, expressionOf(spec), disposables, 0.008);
    const holder = new Group();
    holder.rotation.y = spec.yaw ?? 0.34;
    holder.add(rig.root);
    scene.add(holder);
    const previous = built;
    built = { castId: spec.castId, holder, rig, disposables };
    if (previous) teardown(previous);
    lastSpec = "";
    onChange();
  };

  /** First connected, visible figure anchor (hidden responsive boxes measure 0x0 and are skipped). */
  const findAnchor = () => {
    for (const [element, spec] of currentFigureAnchors()) {
      if (!element.isConnected) continue;
      const box = element.getBoundingClientRect();
      if (box.width > 1 && box.height > 1) return { element, spec, box };
    }
    return null;
  };

  return {
    measure() {
      const found = findAnchor();
      if (!found) {
        const changed = anchor !== null;
        anchor = null;
        markPainted(null);
        return changed;
      }
      const { element, spec, box } = found;
      const canvasBox = canvas.getBoundingClientRect();
      anchor = {
        element,
        spec,
        x: box.left - canvasBox.left,
        y: box.top - canvasBox.top,
        w: box.width,
        h: box.height,
      };
      if (!CAST_MODELS[spec.castId] || failed.has(spec.castId)) {
        markPainted(null);
        return false;
      }
      if (built?.castId !== spec.castId) {
        if (building !== spec.castId) void build(spec);
        markPainted(null);
        return false;
      }
      let changed = false;
      const yaw = spec.yaw ?? 0.34;
      const specKey = `${spec.clip}|${spec.eyes}|${spec.mouth}|${spec.blink ? 1 : 0}|${spec.talk ? 1 : 0}|${yaw.toFixed(3)}`;
      if (specKey !== lastSpec) {
        lastSpec = specKey;
        built.holder.rotation.y = yaw;
        setGeChanExpression(built.rig, expressionOf(spec));
        changed = true;
      }
      const boxKey = `${anchor.x.toFixed(1)},${anchor.y.toFixed(1)},${anchor.w.toFixed(1)},${anchor.h.toFixed(1)}`;
      if (boxKey !== lastBox) {
        lastBox = boxKey;
        changed = true;
      }
      return changed;
    },
    draw(time, options) {
      if (renderer.getContext().isContextLost()) return;
      if (!anchor || !built || built.castId !== anchor.spec.castId) return;
      const scale = Math.min(dpr, 2);
      const pw = Math.max(2, Math.round(anchor.w * scale));
      const ph = Math.max(2, Math.round(anchor.h * scale));
      if (target.width !== pw || target.height !== ph) target.setSize(pw, ph);
      const aspect = anchor.w / Math.max(1, anchor.h);
      if (Math.abs(camera.aspect - aspect) > 1e-3) {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      }
      animateGeChan(built.rig, time, options);

      const width = canvas.clientWidth || 1;
      const height = canvas.clientHeight || 1;
      const x0 = (anchor.x / width) * 2 - 1;
      const x1 = ((anchor.x + anchor.w) / width) * 2 - 1;
      const y0 = 1 - ((anchor.y + anchor.h) / height) * 2;
      const y1 = 1 - (anchor.y / height) * 2;
      compositeUniforms.uRect.value = [x0, y0, x1, y1];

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
      markPainted(anchor.element);
    },
    resize(_width, _height, nextDpr) {
      dpr = nextDpr;
      lastBox = "";
    },
    restore() {
      lastBox = "";
      if (built) {
        if (built.rig.eyesMap) built.rig.eyesMap.needsUpdate = true;
        if (built.rig.mouthMap) built.rig.mouthMap.needsUpdate = true;
      }
    },
    active() {
      return currentFigureAnchors().size > 0;
    },
    showing() {
      return painted !== null;
    },
    box() {
      return painted && anchor ? { x: anchor.x, y: anchor.y, w: anchor.w, h: anchor.h } : null;
    },
    lost() {
      markPainted(null);
      lastBox = "";
      lastSpec = "";
    },
    dispose() {
      disposed = true;
      markPainted(null);
      if (built) teardown(built);
      built = null;
      target.dispose();
      quad.dispose();
      composite.dispose();
    },
  };
}
