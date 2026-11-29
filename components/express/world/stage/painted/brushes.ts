/**
 * The soft shapes the painted trail needs beside its sprite sheet (shadows, pad
 * light, gradients), painted once on 2D canvases and tinted where used.
 */
import { Texture } from "pixi.js";

export type Brushes = {
  /** Soft round shadow or blot, white; tint it and squash it. */
  soft: Texture;
  /** A nearly solid disc with a soft rim. */
  disc: Texture;
  /** A thin ring. */
  ring: Texture;
  /** Opaque at the top, clear at the bottom. */
  fade: Texture;
  destroy(): void;
};

function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2D canvas for the painted trail's brushes");
  draw(ctx);
  return Texture.from(canvas);
}

function radial(stops: readonly (readonly [number, number])[]) {
  return paint(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, alpha] of stops) gradient.addColorStop(at, `rgba(255,255,255,${alpha})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

export function createBrushes(): Brushes {
  const soft = radial([[0, 1], [0.3, 0.8], [0.62, 0.36], [1, 0]]);
  const disc = radial([[0, 1], [0.86, 1], [1, 0]]);
  const ring = radial([[0, 0], [0.76, 0], [0.86, 1], [0.92, 0.85], [1, 0]]);
  const fade = paint(4, 128, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 128);
    // Eased, so neither end of the ramp reads as a line.
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      gradient.addColorStop(t, `rgba(255,255,255,${1 - t * t * (3 - 2 * t)})`);
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 4, 128);
  });
  return {
    soft,
    disc,
    ring,
    fade,
    destroy: () => {
      for (const texture of [soft, disc, ring, fade]) texture.destroy(true);
    },
  };
}
