import type { ComponentProps } from "react";
import { cn } from "cn";
import { BossArt } from "./BossArt";

/**
 * The boss's shadow, the opponent of a shadow duel: the boss drawn in its own
 * art, desaturated and dimmed. A stand-in until task 8 gives the shadow its own
 * treatment; callers use only this component, so the swap stays here.
 */
export function BossShadow({ className, ...props }: ComponentProps<typeof BossArt>) {
  return <BossArt {...props} className={cn("opacity-75 brightness-90 grayscale", className)} />;
}
