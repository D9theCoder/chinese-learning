import type { ComponentProps } from "react";
import { BossHsk1, type BossHsk1State } from "./bosses/hsk-1/BossHsk1";

export type BossArtState = BossHsk1State;

/**
 * A region's boss. Regions share their planet's boss, and only HSK 1 has one
 * yet, so every planet draws it until the owner decides how many there are
 * (this is where a planet id will choose between them). Decorative: the boss's
 * name and status are text beside it.
 */
export function BossArt({ state = "idle", ...props }: Omit<ComponentProps<typeof BossHsk1>, "state"> & { state?: BossArtState }) {
  return <BossHsk1 state={state} {...props} />;
}
