import type { ComponentProps } from "react";
import { cn } from "cn";
import { BOSS_FX_VIEWBOX, bossFxInner, type BossFxKind } from "./parts";

export type { BossFxKind };

/**
 * A one-shot reveal effect over the boss: a hit, a partial hit or a whiff.
 * Stack it above the boss in the shield's 320 box and give it a `key` per
 * reveal step so it replays. Every part is invisible at rest. Decorative:
 * the outcome is text beside it. The art lives in `./parts.ts`.
 */
export function BossFx({ kind, className, ...props }: Omit<ComponentProps<"svg">, "children"> & { kind: BossFxKind }) {
  return (
    <svg
      viewBox={BOSS_FX_VIEWBOX}
      data-kind={kind}
      aria-hidden="true"
      focusable="false"
      className={cn("boss-fx", className)}
      dangerouslySetInnerHTML={{ __html: bossFxInner(kind) }}
      {...props}
    />
  );
}
