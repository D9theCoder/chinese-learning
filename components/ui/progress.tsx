import * as React from "react";
import { cn } from "cn";
import { Seal } from "./seal";

type ProgressCellState = "finished" | "visited" | "pending";

type ProgressProps = Omit<React.ComponentProps<"div">, "children"> & {
  value: number;
  max: number;
  /** Fills with the lit accent once the goal is reached. */
  complete?: boolean;
  /** `night` sits on a night panel; `light` on the page surface. */
  tone?: "night" | "light";
  /** Draw the count as stamped practice cells instead of a bar. For small goals. */
  cells?: boolean;
  /** Number of visited-but-unfinished cells when `cellStates` is not supplied. */
  visited?: number;
  /** Explicit per-cell states for step/question trackers (`finished` stamps the seal). */
  cellStates?: readonly ProgressCellState[];
  /** Human-readable assistive summary of position and finished count. */
  valueText?: string;
  "aria-label": string;
};

/** The one progress bar: a thin track whose fill scales from the left. With
 * `cells`, a short count is drawn as one practice cell per unit and each
 * finished unit is stamped with a seal. */
function Progress({
  value,
  max,
  complete,
  tone = "light",
  cells,
  visited,
  cellStates,
  valueText,
  className,
  ...props
}: ProgressProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  if (cells) {
    return (
      <div
        role="progressbar"
        data-slot="progress-cells"
        data-tone={tone}
        className={cn("hanzi-cells", className)}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(value, max)}
        aria-valuetext={valueText}
        {...props}
      >
        {Array.from({ length: max }, (_, index) => {
          const state: ProgressCellState = cellStates
            ? (cellStates[index] ?? "pending")
            : index < value
              ? "finished"
              : visited !== undefined && index < visited
                ? "visited"
                : "pending";
          return (
            <span key={index} className="hanzi-cell" data-state={state} aria-hidden="true">
              {state === "finished" ? <Seal data-size="sm" /> : null}
            </span>
          );
        })}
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

export { Progress, type ProgressCellState };
