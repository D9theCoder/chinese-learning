import type { Container } from "pixi.js";

/**
 * The seams of the painted trail. The layer (`layer.ts`) places things in the
 * trail's own CSS px, x right and y down; each actor lives in its own file and
 * only has to draw itself around its origin.
 */
export type PaintedActor = {
  /** Its origin is where it stands on the ground. */
  view: Container;
  /** `time` is the stage clock in seconds. `animated` false asks for the one resting frame. */
  update(time: number, animated: boolean): void;
  destroy(): void;
};

export type PaintedGeChan = PaintedActor & {
  /** How far through one hop, 0 to 1, or null on the ground. The layer moves `view`; this poses the body. */
  setHop(progress: number | null): void;
  /** Celebrating on a cleared region. */
  setCheer(on: boolean): void;
};

export type PaintedAtmosphere = {
  /** Under everything that stands: pools of lantern light, glints. */
  below: Container;
  /** Over everything: fireflies, petals. */
  above: Container;
  update(time: number, animated: boolean): void;
  destroy(): void;
};

export type AtmosphereSpec = {
  /** The trail's size. */
  width: number;
  height: number;
  /** The lit lanterns' centres, each with the ground point under it. */
  lanterns: readonly { x: number; y: number; ground: number }[];
};

/** What the stage asks of the layer that draws trails and chapter maps. */
export type DioramaLayer = {
  /** Reads the trail's boxes; true when the scene moved, was rebuilt or left. */
  measure(): boolean;
  /** Advances the hop, the fade and the characters; true while anything is moving. */
  step(dt: number): boolean;
  draw(time: number): void;
  settle(): void;
  setMotion(allowed: boolean): void;
  resize(width: number, height: number, dpr: number): void;
  /** Repaints the cached scenery after the WebGL context comes back. */
  restore(): void;
  active(): boolean;
  dispose(): void;
};
