import { useId, type ComponentProps } from "react";
import { cn } from "cn";
import { BOSS_HSK1_VIEWBOX, bossHsk1Inner, type BossHsk1State } from "./parts";

export type { BossHsk1State };

/**
 * The HSK 1 boss, a hollow paper-lantern spirit. The art lives in
 * `./parts.ts`; this only frames it. Decorative: the boss's name and status are
 * text beside it.
 */
export function BossHsk1({ state = "idle", className, ...props }: Omit<ComponentProps<"svg">, "children"> & { state?: BossHsk1State }) {
  const prefix = `${useId().replace(/[^a-zA-Z0-9-]/g, "")}-bh`;
  return (
    <svg
      viewBox={BOSS_HSK1_VIEWBOX}
      data-boss-art="hsk-1"
      data-state={state}
      aria-hidden="true"
      focusable="false"
      className={cn("boss-hsk1", className)}
      dangerouslySetInnerHTML={{ __html: bossHsk1Inner(prefix, state) }}
      {...props}
    />
  );
}
