import { Container, MeshPlane, Sprite, type Spritesheet } from "pixi.js";
import { softDot } from "./soft";
import type { PaintedActor } from "./types";

// The boss floats over its platform. It is one painting on a grid mesh: the grid
// bends to swing the hanging arms and the tassel, so no layered parts are needed.

const HOVER = 8;
// The trail leaves little room above the boss's stop, so it floats over the
// front of its platform rather than above the middle.
const DROP = 36;
const COLUMNS = 13;
const ROWS = 15;

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * How freely a point of the painting swings, from 0 (the body) to 1: the arms
 * hang down both sides, the tassel under the middle. `u` and `v` run 0 to 1
 * across and down the boss's frame.
 */
export function swingWeights(u: number, v: number): { arm: number; tassel: number } {
  const side = smooth(0.2, 0.06, u) + smooth(0.8, 0.94, u);
  const middle = smooth(0.28, 0.42, u) * smooth(0.72, 0.58, u);
  return { arm: Math.min(1, side) * smooth(0.42, 0.82, v), tassel: middle * smooth(0.8, 0.97, v) };
}

export function createBoss(sheet: Spritesheet, defeated: boolean): PaintedActor {
  const texture = sheet.textures[defeated ? "boss_defeated" : "boss"];
  const view = new Container();

  const shadow = new Sprite(softDot());
  shadow.anchor.set(0.5);
  shadow.tint = 0x050b14;
  shadow.alpha = 0.55;

  const aura = new Sprite(softDot());
  aura.anchor.set(0.5);
  aura.blendMode = "add";
  aura.tint = defeated ? 0xffd27a : 0xff6a3a;

  const body = new MeshPlane({ texture, verticesX: COLUMNS, verticesY: ROWS });
  const { width, height } = texture;
  body.pivot.set(width / 2, height * 0.98);
  const rest = Float32Array.from(body.geometry.positions);
  const weights = Array.from({ length: rest.length / 2 }, (_, index) => swingWeights(rest[index * 2] / width, rest[index * 2 + 1] / height));

  view.addChild(shadow, aura, body);

  return {
    view,
    update(time, animated) {
      const t = animated ? time : 0;
      // Beaten, it bobs lightly; unbeaten, it floats slower and leans in now and then.
      const bob = Math.sin(t * (defeated ? 2.4 : 1.6));
      const cycle = t % 5.5;
      const lunge = !defeated && animated && cycle > 4.7 ? Math.sin(((cycle - 4.7) / 0.8) * Math.PI) : 0;
      const lift = HOVER + bob * 4;

      body.position.set(0, DROP - lift + lunge * 5);
      shadow.position.set(0, DROP);
      body.rotation = Math.sin(t * 0.9) * 0.045;
      const breath = 1 + Math.sin(t * 2.2) * 0.012 + lunge * 0.07;
      body.scale.set(breath * (animated ? 1 + Math.sin(t * 3.2) * 0.006 : 1), breath);

      shadow.width = width * (0.62 - bob * 0.04);
      shadow.height = shadow.width * 0.34;
      aura.position.set(0, DROP - lift - height * 0.5);
      const pulse = 1 + Math.sin(t * 2.2) * 0.07 + lunge * 0.2;
      aura.width = aura.height = width * 1.7 * pulse;
      aura.alpha = (defeated ? 0.3 : 0.36) + lunge * 0.2;

      const positions = body.geometry.positions;
      for (let index = 0; index < weights.length; index += 1) {
        const { arm, tassel } = weights[index];
        if (!arm && !tassel) continue;
        const down = rest[index * 2 + 1] / height;
        // The two arms swing against each other.
        const hand = rest[index * 2] < width / 2 ? 1 : -1;
        const swing = animated ? arm * hand * Math.sin(t * 2.1 - down * 2) * 4.5 + tassel * Math.sin(t * 2.7 - down * 5) * 5 : 0;
        positions[index * 2] = rest[index * 2] + swing;
        positions[index * 2 + 1] = rest[index * 2 + 1] - (animated ? arm * Math.sin(t * 2.1) * 1.5 : 0);
      }
      body.geometry.positions = positions;
    },
    destroy() {
      // The textures stay: the sheet and the soft dot are shared.
      body.geometry.destroy();
      view.destroy({ children: true });
    },
  };
}
