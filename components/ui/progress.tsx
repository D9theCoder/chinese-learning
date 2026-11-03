import * as React from "react";
import { cn } from "cn";

type ProgressProps = Omit<React.ComponentProps<"div">, "children"> & {
  value: number;
  max: number;
  /** Fills with the lit accent once the goal is reached. */
  complete?: boolean;
  /** `night` sits on a night panel; `light` on the page surface. */
  tone?: "night" | "light";
  "aria-label": string;
};

/** The one progress bar: a thin track whose fill scales from the left. */
function Progress({ value, max, complete, tone = "light", className, ...props }: ProgressProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div
      role="progressbar"
      data-slot="progress"
      data-tone={tone}
      className={cn(className)}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      {...props}
    >
      <span data-complete={complete || undefined} style={{ transform: `scaleX(${ratio})` }} />
    </div>
  );
}

export { Progress };
