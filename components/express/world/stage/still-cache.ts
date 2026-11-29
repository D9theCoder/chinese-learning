import {
  AlwaysDepth,
  CustomBlending,
  DepthTexture,
  Mesh,
  NoBlending,
  NormalBlending,
  OneFactor,
  OneMinusDstAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  WebGLRenderTarget,
  type Camera,
  type Material,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from "three";

/** Layers: scenery that holds still, things that move, and the quad that lays the cached picture down. */
const STILL = 0;
const MOVING = 1;
const COPY = 2;

const COPY_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const COPY_FRAGMENT = /* glsl */ `
uniform sampler2D uScene;
uniform sampler2D uDepth;
varying vec2 vUv;
void main() {
  gl_FragColor = texture2D(uScene, vUv);
  // A partly covered pixel stays open in depth, so a backdrop can fill the rest of it.
  gl_FragDepth = gl_FragColor.a < 0.999 ? 1.0 : texture2D(uDepth, vUv).r;
}
`;

/** Draw order within the resting pass: the cached picture, then what lies behind it, then the rest. */
const FIRST = -Number.MAX_SAFE_INTEGER;
const SECOND = FIRST + 1;

/**
 * A backdrop is a surface that holds its place but changes its look (the sea):
 * it hides what is under it in the cached picture, and is shaded live behind it.
 */
export type Backdrop = Mesh<Mesh["geometry"], Material>;

/**
 * Paints a scene's still objects once, with their depth, then redraws only the
 * moving ones over that picture, so a resting frame does not shade the whole
 * ground and scenery again. The street does the same for itself (street.ts).
 */
export function createStillCache(renderer: WebGLRenderer, scene: Scene) {
  let still: WebGLRenderTarget | null = null;
  let size = { w: 2, h: 2 };
  let fresh = false;
  let backdrops: Backdrop[] = [];
  const geometry = new PlaneGeometry(2, 2);
  const material = new ShaderMaterial({
    vertexShader: COPY_VERTEX,
    fragmentShader: COPY_FRAGMENT,
    uniforms: { uScene: { value: null as unknown }, uDepth: { value: null as unknown } },
    depthFunc: AlwaysDepth,
    blending: NoBlending,
  });
  // Drawn first in the same pass as the moving objects, which then depth-test against it.
  const copy = new Mesh(geometry, material);
  copy.frustumCulled = false;
  copy.renderOrder = FIRST;
  copy.layers.set(COPY);
  scene.add(copy);

  const release = () => {
    still?.depthTexture?.dispose();
    still?.dispose();
    still = null;
    fresh = false;
  };

  const paintStill = (camera: Camera, into: WebGLRenderTarget) => {
    // Depth only, and first: whatever lies under a backdrop must never be painted.
    for (const mesh of backdrops) {
      mesh.material.colorWrite = false;
      mesh.renderOrder = FIRST;
    }
    camera.layers.set(STILL);
    renderer.setRenderTarget(into);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);
    for (const mesh of backdrops) {
      mesh.material.colorWrite = true;
      mesh.renderOrder = 0;
    }
  };

  /** Slides the backdrops in behind the cached picture (or back to normal drawing). */
  const placeBehind = (behind: boolean) => {
    for (const mesh of backdrops) {
      mesh.renderOrder = behind ? SECOND : 0;
      const { material } = mesh;
      material.blending = behind ? CustomBlending : NormalBlending;
      material.blendSrc = OneMinusDstAlphaFactor;
      material.blendDst = OneFactor;
    }
  };

  return {
    /** Puts the subtrees that move on their own layer; lights serve both. */
    separate(root: Object3D, moving: Iterable<Object3D>, behind: readonly Backdrop[] = []) {
      root.traverse((object) => {
        if ((object as Object3D & { isLight?: boolean }).isLight) object.layers.enableAll();
      });
      for (const subtree of moving) subtree.traverse((object) => object.layers.set(MOVING));
      backdrops = [...behind];
      // Its depth belongs to the cached picture and its colour to every frame.
      for (const mesh of backdrops) {
        mesh.layers.set(STILL);
        mesh.layers.enable(MOVING);
      }
      fresh = false;
    },
    /** The still scenery changed, or the context lost the picture of it. */
    invalidate() {
      fresh = false;
    },
    resize(w: number, h: number) {
      size = { w, h };
      still?.setSize(w, h);
      fresh = false;
    },
    /**
     * Renders the scene into `target`. While `resting`, the still scenery comes
     * from the cache; otherwise everything is drawn directly.
     */
    render(camera: Camera, target: WebGLRenderTarget, resting: boolean) {
      if (!resting) {
        fresh = false;
        camera.layers.set(STILL);
        camera.layers.enable(MOVING);
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        return;
      }
      if (!still) {
        still = new WebGLRenderTarget(size.w, size.h, { samples: 4, colorSpace: SRGBColorSpace, depthTexture: new DepthTexture(size.w, size.h) });
        material.uniforms.uScene.value = still.texture;
        material.uniforms.uDepth.value = still.depthTexture;
        fresh = false;
      }
      if (!fresh) {
        paintStill(camera, still);
        fresh = true;
      }
      placeBehind(true);
      camera.layers.set(MOVING);
      camera.layers.enable(COPY);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      placeBehind(false);
    },
    /** Frees the cached picture while there is nothing to show. */
    release,
    dispose() {
      release();
      scene.remove(copy);
      geometry.dispose();
      material.dispose();
    },
  };
}
