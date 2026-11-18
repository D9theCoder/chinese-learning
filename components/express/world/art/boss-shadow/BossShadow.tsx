import { useId, type ComponentProps } from "react";
import { cn } from "cn";
import { BOSS_SHADOW_VIEWBOX, bossShadowInner, type BossShadowState } from "./parts";

/** The boss's shadow, the opponent of a shadow duel. Art in `./parts.ts`. Decorative. */
export function BossShadow({ state = "idle", className, ...props }: Omit<ComponentProps<"svg">, "children"> & { state?: BossShadowState }) {
  const prefix = `${useId().replace(/[^a-zA-Z0-9-]/g, "")}-bs`;
  return (
    <svg
      viewBox={BOSS_SHADOW_VIEWBOX}
      data-boss-shadow="hsk-1"
      data-state={state}
      aria-hidden="true"
      focusable="false"
      className={cn("boss-shadow", className)}
      dangerouslySetInnerHTML={{ __html: bossShadowInner(prefix, state) }}
      {...props}
    />
  );
}
