import { Texture } from "pixi.js";

let glow: Texture | null = null;

/** One round, soft-edged white dot, shared by every glow, shadow and firefly. */
export function softDot(): Texture {
  if (!glow) {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d")!;
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.35, "rgba(255,255,255,0.55)");
    gradient.addColorStop(0.7, "rgba(255,255,255,0.14)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    glow = Texture.from(canvas);
  }
  return glow;
}

/** Frees the dot's copy on the GPU; call it inside the host's `run`. The next draw uploads it again. */
export const releaseSoftDot = () => glow?.source.unload();
