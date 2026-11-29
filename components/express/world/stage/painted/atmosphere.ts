import { Container, Sprite } from "pixi.js";
import { softDot } from "./soft";
import type { AtmosphereSpec, PaintedAtmosphere } from "./types";

// Dusk life over the painted trail: lantern light spilling on the ground and
// round each lamp, and fireflies. Lamp light is part of a lit lantern, so it
// stays at rest; fireflies only exist while things move.

/** One firefly per this many px of trail height. */
const FIREFLY_EVERY = 34;
/** How much faster than the ground the nearer fireflies scroll. */
const PARALLAX = 0.14;

export type Firefly = { x: number; y: number; reachX: number; reachY: number; speed: number; phase: number; near: boolean };

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The same trail always gets the same fireflies. They favour its edges, off the path. */
export function fireflies(width: number, height: number): Firefly[] {
  const random = seeded(Math.round(width) * 31 + Math.round(height));
  return Array.from({ length: Math.round(height / FIREFLY_EVERY) }, (_, index) => {
    const edge = random() * random() * 0.5;
    return {
      x: (random() < 0.5 ? edge : 1 - edge) * width,
      y: random() * height,
      reachX: 8 + random() * 22,
      reachY: 6 + random() * 16,
      speed: 0.25 + random() * 0.45,
      phase: random() * Math.PI * 2,
      near: index % 3 === 0,
    };
  });
}

export function createAtmosphere({ width, height, lanterns }: AtmosphereSpec): PaintedAtmosphere {
  const below = new Container();
  const above = new Container();
  const light = (tint: number, w: number, h: number, x = 0, y = 0, alpha = 1) => {
    const sprite = new Sprite(softDot());
    sprite.anchor.set(0.5);
    sprite.blendMode = "add";
    sprite.tint = tint;
    sprite.width = w;
    sprite.height = h;
    sprite.position.set(x, y);
    sprite.alpha = alpha;
    return sprite;
  };

  const lamps = lanterns.map(({ x, y, ground }) => {
    const pool = light(0xff8a2a, 132, 70, x, ground - 4);
    const halo = light(0xffa23c, 54, 54, x, y);
    below.addChild(pool);
    above.addChild(halo);
    return { pool, halo };
  });

  const flies = fireflies(width, height).map((fly) => {
    const view = new Container();
    const size = fly.near ? 1.35 : 1;
    view.addChild(light(0xcfe96a, 18 * size, 18 * size, 0, 0, 0.55), light(0xfff7c2, 5.5 * size, 5.5 * size));
    above.addChild(view);
    return { fly, view };
  });

  return {
    below,
    above,
    update(time, animated) {
      lamps.forEach(({ pool, halo }, index) => {
        const flicker = animated ? Math.sin(time * 7.1 + index * 1.7) * 0.06 + Math.sin(time * 12.7 + index) * 0.04 : 0;
        pool.alpha = 0.3 * (1 + flicker);
        halo.alpha = 0.46 * (1 + flicker * 1.6);
      });
      // Where the trail sits on screen, so the nearer fireflies slide past it on scroll.
      const scroll = above.worldTransform.d ? above.getGlobalPosition().y / above.worldTransform.d : 0;
      for (const { fly, view } of flies) {
        view.visible = animated;
        if (!animated) continue;
        const a = time * fly.speed + fly.phase;
        view.position.set(
          fly.x + Math.sin(a) * fly.reachX + Math.sin(a * 2.3) * 4,
          fly.y + Math.cos(a * 0.7) * fly.reachY + (fly.near ? scroll * PARALLAX : 0),
        );
        view.alpha = 0.15 + 0.85 * Math.max(0, Math.sin(time * (1.1 + fly.speed) + fly.phase * 3)) ** 2;
      }
    },
    destroy() {
      below.destroy({ children: true });
      above.destroy({ children: true });
    },
  };
}
