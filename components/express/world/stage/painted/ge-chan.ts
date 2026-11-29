import { Assets, Container, Sprite, type Texture } from "pixi.js";
import type { PaintedGeChan } from "./types";

/** Ge-chan's height on the trail, in CSS px. */
const HEIGHT = 96;

/** Stand-in: the still, until the puppet is rigged here. */
export async function createGeChan(): Promise<PaintedGeChan> {
  const texture = await Assets.load<Texture>("/world/cast/ge-chan-full.webp");
  const view = new Container();
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5, 0.97);
  sprite.scale.set(HEIGHT / texture.height);
  view.addChild(sprite);
  return { view, setHop() {}, update() {}, destroy: () => view.destroy({ children: true }) };
}
