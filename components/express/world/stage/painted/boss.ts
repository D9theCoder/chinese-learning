import { Container, Sprite, type Spritesheet } from "pixi.js";
import type { PaintedActor } from "./types";

/** Stand-in: the boss's still, until it is rigged here. */
export function createBoss(sheet: Spritesheet, defeated: boolean): PaintedActor {
  const view = new Container();
  view.addChild(new Sprite(sheet.textures[defeated ? "boss_defeated" : "boss"]));
  return { view, update() {}, destroy: () => view.destroy({ children: true }) };
}
