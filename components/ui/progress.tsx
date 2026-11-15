import * as React from "react";
import { cn } from "cn";
import { Seal } from "./seal";

type ProgressProps = Omit<React.ComponentProps<"div">, "children"> & {
  value: number;
  max: number;
  /** Fills with the lit accent once the goal is reached. */
  complete?: boolean;
  /** `night` sits on a night panel; `light` on the page surface. */
  tone?: "night" | "light";
  /** Draw the count as stamped practice cells instead of a bar. For small goals. */
  cells?: boolean;
  "aria-label": string;
};

/** The one progress bar: a thin track whose fill scales from the left. With
 * `cells`, a short count is drawn as one practice cell per unit and each
 * finished unit is stamped with a seal. */
function Progress({ value, max, complete, tone = "light", cells, className, ...props }: ProgressProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  if (cells) {
    return (
      <div
        role="progressbar"
        data-slot="progress-cells"
        className={cn("hanzi-cells", className)}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(value, max)}
        {...props}
      >
        {Array.from({ length: max }, (_, index) => (
          <span key={index} className="hanzi-cell" aria-hidden="true">
            {index < value ? <Seal data-size="sm" /> : null}
          </span>
        ))}
      </div>
    );
  }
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
