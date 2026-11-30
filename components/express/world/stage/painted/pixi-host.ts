import { WebGLRenderer as PixiRenderer, type Container, type RenderTexture } from "pixi.js";
import { Vector2, Vector4, type WebGLRenderer } from "three";

/** A rectangle in CSS px from the canvas's top-left corner. */
export type Crop = { left: number; top: number; right: number; bottom: number };

/**
 * PixiJS drawing into the world stage's own WebGL context, so the stage keeps
 * one canvas. The stage owns the canvas size and clears it; Pixi only paints
 * over what is there.
 *
 * Both libraries cache the context's state, so every PixiJS call that touches
 * the GPU goes through here. Besides rendering, that is resizing a texture,
 * uploading changed geometry, and unloading or destroying anything drawn: PixiJS
 * does those at once, from listeners, and a call made outside leaves three.js
 * drawing from a stale cache.
 *
 * Never destroy the Pixi renderer: its `destroy()` forces the shared context to
 * be lost. It goes when the stage's canvas goes.
 */
export type PaintedHost = {
  /** Runs `work`, which touches the GPU through PixiJS without drawing to the stage. Draws nest in it. */
  run<T>(work: () => T): T;
  /** Draws `root` (in canvas pixels) inside `crop`, keeping the stage's own scissor. */
  draw(root: Container, crop: Crop): void;
  /** Draws `root` into an offscreen texture, cleared first. The stage's scissor does not clip it. */
  paint(root: Container, target: RenderTexture): void;
};

const hosts = new WeakMap<WebGLRenderer, Promise<PaintedHost>>();

export function paintedHost(three: WebGLRenderer): Promise<PaintedHost> {
  let host = hosts.get(three);
  if (!host) {
    host = createHost(three);
    hosts.set(three, host);
  }
  return host;
}

async function createHost(three: WebGLRenderer): Promise<PaintedHost> {
  const canvas = three.domElement;
  const gl = three.getContext() as WebGL2RenderingContext;
  const pixi = new PixiRenderer();
  const buffer = new Vector2();
  const css = new Vector2();
  const before = new Vector4();
  // Pixi claims the canvas's touch gestures; the stage canvas takes no input.
  const touchAction = canvas.style.touchAction;
  try {
    await pixi.init({ context: gl, canvas, width: canvas.width, height: canvas.height, resolution: 1, autoDensity: false, clearBeforeRender: false });
  } finally {
    canvas.style.touchAction = touchAction;
    // The stage may have resized while Pixi started: put its size back.
    three.getDrawingBufferSize(buffer);
    if (canvas.width !== buffer.x || canvas.height !== buffer.y) {
      canvas.width = buffer.x;
      canvas.height = buffer.y;
    }
    three.resetState();
  }

  let running = false;
  /** Hands the context to Pixi for `work` and back to three.js, scissor and all, however `work` ends. */
  const run = <T>(work: () => T): T => {
    if (running) return work();
    const scissored = three.getScissorTest();
    const scissor = three.getScissor(new Vector4());
    running = true;
    try {
      pixi.resetState();
      return work();
    } finally {
      running = false;
      // Pixi's last vertex array stays bound otherwise, and three.js would write into it.
      gl.bindVertexArray(null);
      three.resetState();
      three.setScissor(scissor);
      three.setScissorTest(scissored);
    }
  };

  return {
    run,
    paint(root, target) {
      run(() => {
        gl.disable(gl.SCISSOR_TEST);
        pixi.render({ container: root, target, clear: true, clearColor: [0, 0, 0, 0] });
      });
    },
    draw(root, crop) {
      three.getDrawingBufferSize(buffer);
      three.getSize(css);
      const scissored = three.getScissorTest();
      three.getScissor(before);
      // WebGL counts from the bottom; a partial redraw's clip still applies.
      let left = crop.left;
      let right = crop.right;
      let bottom = css.y - crop.bottom;
      let top = css.y - crop.top;
      if (scissored) {
        left = Math.max(left, before.x);
        right = Math.min(right, before.x + before.z);
        bottom = Math.max(bottom, before.y);
        top = Math.min(top, before.y + before.w);
      }
      if (right <= left || top <= bottom) return;
      run(() => {
        if (pixi.screen.width !== buffer.x || pixi.screen.height !== buffer.y) pixi.resize(buffer.x, buffer.y);
        three.setScissor(left, bottom, right - left, top - bottom);
        three.setScissorTest(true);
        pixi.render({ container: root, clear: false });
      });
    },
  };
}
