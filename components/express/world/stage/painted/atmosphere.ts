import { Container } from "pixi.js";
import type { AtmosphereSpec, PaintedAtmosphere } from "./types";

/** Stand-in: no glow or fireflies yet. */
export function createAtmosphere(spec: AtmosphereSpec): PaintedAtmosphere {
  void spec;
  const below = new Container();
  const above = new Container();
  return {
    below,
    above,
    update() {},
    destroy() {
      below.destroy({ children: true });
      above.destroy({ children: true });
    },
  };
}
