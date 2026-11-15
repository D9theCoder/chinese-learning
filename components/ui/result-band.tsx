"use client";

import { useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { WarningIcon } from "@/components/icons";
import { cn } from "cn";
import { Seal } from "@/components/ui/seal";
import { useT } from "@/lib/i18n/LanguageProvider";

export type ResultBandOutcome = "correct" | "incorrect";

export type ResultBandProps = Omit<ComponentProps<"section">, "children"> & {
  outcome: ResultBandOutcome;
  /** Override the default "Correct" / "Not quite" outcome heading. */
  heading?: ReactNode;
  /** Supporting feedback or answer explanation. */
  message?: ReactNode;
  /** Primary next action placed in thumb reach. */
  action: ReactNode;
  /** Optional secondary action beside the primary action. */
  secondaryAction?: ReactNode;
  /** Stamp the cinnabar seal on correct outcomes (default true). */
  seal?: boolean;
  /** Live-region announcement politeness for outcome and message. */
  live?: "polite" | "assertive" | "off";
};

/** Bottom-of-screen feedback band for a checked answer. */
export function ResultBand({
  outcome,
  heading,
  message,
  action,
  secondaryAction,
  seal = true,
  live = "polite",
  className,
  ...props
}: ResultBandProps) {
  const t = useT();
  const defaultHeading = outcome === "correct" ? t("Correct") : t("Not quite");
  const bandRef = useRef<HTMLElement>(null);
  const [spacerHeight, setSpacerHeight] = useState(0);

  useLayoutEffect(() => {
    const element = bandRef.current;
    if (!element) return;
    const measure = () => {
      const next = Math.ceil(element.getBoundingClientRect().height);
      setSpacerHeight((current) => (current === next ? current : next));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [outcome, heading, message, action, secondaryAction]);

  return (
    <>
      <div
        data-slot="result-band-spacer"
        aria-hidden="true"
        style={spacerHeight > 0 ? { height: spacerHeight } : undefined}
      />
      <section
        ref={bandRef}
        data-slot="result-band"
        data-outcome={outcome}
        aria-label={typeof heading === "string" ? heading : defaultHeading}
        className={cn("result-band", className)}
        {...props}
      >
        <div className="result-band-inner">
          <div className="result-band-body" role="status" aria-live={live} aria-atomic="true">
            {outcome === "correct" ? (
              seal ? <Seal className="result-band-seal" /> : null
            ) : (
              <WarningIcon aria-hidden="true" className="result-band-icon" />
            )}
            <div className="result-band-copy">
              <p className="result-band-heading">{heading ?? defaultHeading}</p>
              {message ? <div className="result-band-message">{message}</div> : null}
            </div>
          </div>
          <div className="result-band-actions">
            {secondaryAction}
            {action}
          </div>
        </div>
      </section>
    </>
  );
}
