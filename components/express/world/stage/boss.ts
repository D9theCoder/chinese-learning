import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  WebGLRenderTarget,
  type Material,
  type MeshToonMaterial,
  type Texture,
  type WebGLRenderer,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { bossArt } from "@/lib/express/world/art";
import { bossPose, type BossPose } from "@/lib/express/world/boss-pose";
import { regionKits } from "./biomes";
import { createBossEffects } from "./boss-fx3d";
import { animateBoss, mergeBoss, rigBoss, setBossPose, type BossRig } from "./boss-rig";
import { loadModel, outline } from "./kit";
import { paintedPlanet } from "./painted/art";
import { currentBossAnchors, setBossPainted, type BossAnchorSpec } from "./planet-anchors";

/**
 * The boss on a duel or boss screen, painted by the world stage in its one
 * canvas at the square `BossStage` marks. The boss is rendered into a small
 * multisampled target the size of that square and laid over the sky there,
 * so it follows layout, scrolling and the anchor's own CSS motion (the
 * reveal's jolts and dodges) without a canvas of its own. The screen shows
 * the boss's still until this layer reports it is painting the anchor.
 */
export type BossLayer = {
  /** Reads the anchor's box and spec; true when the picture must be redrawn. */
  measure(): boolean;
  /** `live` false (reduced motion, a held clock) draws the settled picture: burned cards gone, no beat. */
  draw(time: number, live: boolean): void;
  resize(width: number, height: number, dpr: number): void;
  /** True while a boss anchor exists: its box must be read every frame. */
  active(): boolean;
  /** True while the boss is painted, so its idle motion can play. */
  showing(): boolean;
  /** True while a card forms or burns or a reveal beat plays: it needs frames even without idle motion. */
  busy(): boolean;
  /** The painted square in CSS px from the canvas's top left, or null. */
  box(): { x: number; y: number; size: number } | null;
  /** The context is lost: the screen shows the boss's still until a draw lands again. */
  lost(): void;
  dispose(): void;
};

/** The shadow duel's palette (Neon's design notes): ink-violet, amethyst metal, a lavender glow. */
const SHADOW: Record<string, string> = {
  boss_cinnabar: "#1e1c36",
  boss_gold: "#5b4a8a",
  boss_gold_deep: "#463a6e",
  boss_lacquer: "#2b2446",
  boss_lacquer_red: "#2b2446",
  boss_roof_slate: "#171528",
  boss_talisman_paper: "#4a4270",
  boss_talisman_seal: "#8f72d4",
  boss_brow_dark: "#0e0c1a",
};

const COMPOSITE_VERTEX = /* glsl */ `
uniform vec4 uRect;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(mix(uRect.xy, uRect.zw, uv), 0.0, 1.0);
}
`;

/** The boss's square over the sky, in sRGB. */
const COMPOSITE_FRAGMENT = /* glsl */ `
uniform sampler2D uScene;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uScene, vUv);
  gl_FragColor = vec4(c.rgb / max(c.a, 1e-4), c.a);
  #include <colorspace_fragment>
}
`;

/**
 * The pose a screen's boss holds: at rest, redeemed, or having survived the
 * paper; on a paper, guarding its shield (its flame flaring as a card burns).
 */
function poseFor(spec: BossAnchorSpec, burnAge: number | null): BossPose {
  if (spec.pose === "defeated") return bossPose({ phase: "pass", total: 0, answered: 0, defeated: true });
  if (spec.pose === "triumphant") return bossPose({ phase: "fail", total: 0, answered: 0, defeated: false });
  if (spec.shield) {
    return bossPose({
      phase: spec.intro ? "intro" : "active",
      total: spec.shield.count,
      answered: spec.shield.cracked,
      sinceAnswerMs: burnAge,
      defeated: false,
    });
  }
  return bossPose({ phase: "rest", total: 0, answered: 0, defeated: false });
}

type Built = {
  key: string;
  holder: Group;
  rig: BossRig;
  disposables: { dispose(): void }[];
  /** The painted boss's two faces, which flash on a hit; null for the 3D one. */
  painted: MeshBasicMaterial[] | null;
};

/** One boss: each chapter has its own, and its shadow. */
const keyOf = (spec: BossAnchorSpec) => `${spec.planetId}:${spec.chapter}:${spec.shadow ? "shadow" : "boss"}`;

/** The painting's side in the boss scene, its middle's height. */
const PAINTED_SIZE = 1.72;
const PAINTED_CENTRE = 0.82;

export function createBossLayer(renderer: WebGLRenderer, canvas: HTMLCanvasElement, onChange: () => void): BossLayer {
  const target = new WebGLRenderTarget(2, 2, { samples: 4, colorSpace: SRGBColorSpace });
  const scene = new Scene();
  // Framed so the boss fills about three quarters of the square, with room to bob.
  const camera = new PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0.86, 4.2);
  camera.lookAt(0, 0.8, 0);
  scene.add(new HemisphereLight(new Color("#aebbe0"), new Color("#3a2a24"), 1.2));
  const key = new DirectionalLight(new Color("#ffe6c4"), 2.2);
  key.position.set(-2, 3, 4);
  scene.add(key);
  const rim = new DirectionalLight(new Color("#ffd27a"), 1.6);
  rim.position.set(2.5, 2, -3);
  scene.add(rim);

  // The talisman shield, the reveal's slashes and sparks.
  const effects = createBossEffects();
  scene.add(effects.group);
  let lastShield = "";
  let lastReaction = "";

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
  let building: string | null = null;
  const failed = new Set<string>();
  /** The anchor being painted, its spec and its box (CSS px, relative to the canvas). */
  let anchor: { element: HTMLElement; spec: BossAnchorSpec; x: number; y: number; size: number } | null = null;
  let lastBox = "";
  let lastSpec = "";
  let painted: HTMLElement | null = null;

  const markPainted = (element: HTMLElement | null) => {
    if (painted === element) return;
    if (painted) setBossPainted(painted, false);
    painted = element;
    if (element) setBossPainted(element, true);
  };

  const teardown = (old: Built) => {
    scene.remove(old.holder);
    for (const item of old.disposables) item.dispose();
  };

  /** The built boss takes the scene from the last one. */
  const place = (next: Built, shadow: boolean) => {
    scene.add(next.holder);
    const previous = built;
    built = next;
    if (previous) teardown(previous);
    rim.color.set(shadow ? "#8f72d4" : "#ffd27a");
    rim.intensity = shadow ? 2.4 : 1.6;
    lastSpec = "";
    onChange();
  };

  /**
   * A chapter's painted boss: its fierce and calm paintings on two flat
   * boards that bob and sway as the 3D boss does, under the same shield and
   * reveal effects. A duel shows the shadow painting.
   */
  const buildPainted = async (spec: BossAnchorSpec, key: string) => {
    building = key;
    const loader = new TextureLoader();
    const load = async (url: string) => {
      const texture = await loader.loadAsync(url);
      texture.colorSpace = SRGBColorSpace;
      texture.minFilter = LinearMipmapLinearFilter;
      return texture;
    };
    const urls = spec.shadow
      ? [bossArt(spec.planetId, spec.chapter, "boss-shadow"), bossArt(spec.planetId, spec.chapter, "boss-shadow")]
      : [bossArt(spec.planetId, spec.chapter, "boss"), bossArt(spec.planetId, spec.chapter, "boss-calm")];
    let textures: Texture[];
    try {
      textures = await Promise.all(urls.map(load));
    } catch {
      if (building === key) building = null;
      // The screen keeps the boss's still; nothing asks for these again this session.
      failed.add(key);
      onChange();
      return;
    }
    if (disposed || building !== key) {
      for (const texture of textures) texture.dispose();
      return;
    }
    building = null;
    const geometry = new PlaneGeometry(PAINTED_SIZE, PAINTED_SIZE);
    geometry.translate(0, PAINTED_CENTRE, 0);
    const root = new Group();
    const materials = textures.map((map) => new MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    const [fierce, calm] = materials.map((material) => {
      const mesh = new Mesh(geometry, material);
      root.add(mesh);
      return mesh;
    });
    const rig: BossRig = {
      root,
      restY: 0,
      restYaw: 0,
      pose: poseFor(spec, null),
      faces: { fierce, friendly: calm },
      ember: null,
      core: null,
      bells: [],
      ropes: [],
    };
    setBossPose(rig, rig.pose);
    const holder = new Group();
    holder.add(root);
    place({ key, holder, rig, painted: materials, disposables: [geometry, ...materials, ...textures] }, spec.shadow);
  };

  const build = async (spec: BossAnchorSpec, key: string) => {
    if (paintedPlanet(spec.planetId)) return buildPainted(spec, key);
    const kit = regionKits[spec.planetId];
    if (!kit) return;
    building = key;
    let model: GLTF;
    try {
      model = await loadModel(kit.boss);
    } catch {
      if (building === key) building = null;
      // The screen keeps the boss's still; nothing asks for the model again this session.
      failed.add(key);
      onChange();
      return;
    }
    if (disposed || building !== key) return;
    building = null;
    const disposables: { dispose(): void }[] = [];
    const root = model.scene.clone();
    // The model cache shares materials with the region's diorama: this boss owns its own.
    const owned = new Map<Material, Material>();
    root.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const source = mesh.material as Material;
      let own = owned.get(source);
      if (!own) {
        own = source.clone();
        owned.set(source, own);
        disposables.push(own);
        const hex = spec.shadow ? SHADOW[own.name] : undefined;
        if (hex) (own as MeshToonMaterial).color.set(hex);
      }
      mesh.material = own;
    });
    const rig = rigBoss(root, poseFor(spec, null), disposables);
    if (spec.shadow) {
      for (const glow of [rig.ember, rig.core]) {
        if (!glow) continue;
        glow.color.set("#dcc4ff");
        glow.emissive.set("#9f7aea");
      }
      // A lavender rim, so the shadow never sinks into the dusk street.
      disposables.push(outline(root, 0.014, "#8f72d4"));
    } else {
      disposables.push(outline(root, 0.004, "#3a1618"));
    }
    mergeBoss(rig, disposables);
    // The rig bobs and sways the model about its own origin; the holder stays put.
    const holder = new Group();
    holder.add(root);
    place({ key, holder, rig, painted: null, disposables }, spec.shadow);
  };

  /** The first anchor that is on the page and has a size (a hidden layout's measures zero). */
  const findAnchor = () => {
    for (const [element, spec] of currentBossAnchors()) {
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
      const size = Math.min(box.width, box.height);
      anchor = {
        element,
        spec,
        x: box.left - canvasBox.left + (box.width - size) / 2,
        y: box.top - canvasBox.top + (box.height - size) / 2,
        size,
      };
      const key = keyOf(spec);
      if ((!paintedPlanet(spec.planetId) && !regionKits[spec.planetId]) || failed.has(key)) {
        markPainted(null);
        return false;
      }
      if (built?.key !== key) {
        if (building !== key) void build(spec, key);
        markPainted(null);
        return false;
      }
      let changed = false;
      const now = performance.now();
      const shieldKey = spec.shield ? `${spec.shield.count}:${spec.shield.cracked}:${spec.shadow}` : "none";
      if (shieldKey !== lastShield) {
        lastShield = shieldKey;
        effects.setShield(spec.shield ?? null, spec.shadow, now, Boolean(spec.intro));
        changed = true;
      }
      const reactionKey = spec.reaction ? `${spec.reaction.kind}:${spec.reaction.beat}` : "none";
      if (reactionKey !== lastReaction) {
        lastReaction = reactionKey;
        if (spec.reaction) effects.react(spec.reaction.kind, now);
        else effects.stopReaction();
        changed = true;
      }
      const specKey = `${spec.pose}:${spec.intro ? "intro" : ""}:${shieldKey}`;
      if (specKey !== lastSpec) {
        lastSpec = specKey;
        setBossPose(built.rig, poseFor(spec, effects.burnAge(now)));
        changed = true;
      }
      const boxKey = `${anchor.x.toFixed(1)},${anchor.y.toFixed(1)},${anchor.size.toFixed(1)}`;
      if (boxKey !== lastBox) {
        lastBox = boxKey;
        changed = true;
      }
      return changed;
    },
    draw(time, live) {
      if (renderer.getContext().isContextLost()) return;
      if (!anchor || !built || built.key !== keyOf(anchor.spec)) return;
      // Past 2x the boss is no sharper at this size, only dearer to draw.
      const pixels = Math.max(2, Math.round(anchor.size * Math.min(dpr, 2)));
      if (target.width !== pixels || target.height !== pixels) target.setSize(pixels, pixels);
      const now = performance.now();
      // While a card burns the flame flares (the pose follows the burn's age).
      if (live && effects.busy(now)) setBossPose(built.rig, poseFor(anchor.spec, effects.burnAge(now)));
      animateBoss(built.rig, time);
      // A reveal beat: a hit knocks the boss back with a flash of its core,
      // a partial hit less so, and a whiff makes it dodge aside.
      const beat = effects.reaction(now, live);
      for (const material of built.painted ?? []) material.color.setScalar(1);
      built.holder.position.set(0, 0, 0);
      built.holder.rotation.set(0, 0, 0);
      if (beat) {
        const k = Math.sin(Math.PI * Math.min(1, beat.progress * 1.15));
        if (beat.kind === "miss") {
          built.holder.position.x = 0.36 * k;
          built.holder.rotation.z = -0.14 * k;
        } else {
          const strength = beat.kind === "hit" ? 1 : 0.45;
          built.holder.position.z = -0.24 * strength * k;
          built.holder.rotation.x = -0.2 * strength * k;
          built.holder.rotation.z = 0.06 * strength * Math.sin(beat.progress * 18) * (1 - beat.progress);
          const flash = 2.4 * strength * (1 - beat.progress);
          if (built.rig.core) built.rig.core.emissiveIntensity += flash;
          if (built.rig.ember) built.rig.ember.emissiveIntensity += flash;
          for (const material of built.painted ?? []) material.color.setScalar(1 + flash * 0.6);
        }
      }
      effects.update(now, time, live, pixels);
      const width = canvas.clientWidth || 1;
      const height = canvas.clientHeight || 1;
      const x0 = (anchor.x / width) * 2 - 1;
      const x1 = ((anchor.x + anchor.size) / width) * 2 - 1;
      const y0 = 1 - ((anchor.y + anchor.size) / height) * 2;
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
    active() {
      return currentBossAnchors().size > 0;
    },
    showing() {
      return painted !== null;
    },
    busy() {
      return painted !== null && effects.busy(performance.now());
    },
    box() {
      return painted && anchor ? { x: anchor.x, y: anchor.y, size: anchor.size } : null;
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
      effects.dispose();
      target.dispose();
      quad.dispose();
      composite.dispose();
    },
  };
}

