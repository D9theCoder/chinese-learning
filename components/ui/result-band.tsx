"use client";

import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { WarningIcon } from "@/components/icons";
import { cn } from "cn";
import { Seal } from "@/components/ui/seal";
import { useT } from "@/lib/i18n/LanguageProvider";

type ResultBandHostContextValue = {
  host: HTMLElement | null;
  setHost: (node: HTMLElement | null) => void;
};

const ResultBandHostContext = createContext<ResultBandHostContextValue | null>(null);

/**
 * Provides an out-of-subtree portal target for `ResultBand` when the checked
 * item renders inside a surface that creates a fixed-position containing block
 * (such as a `backdrop-filter` plate). The host still lives inside the screen's
 * theme scope so CSS variables and container rules apply unchanged.
 */
export function ResultBandHostProvider({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const value = useMemo(() => ({ host, setHost }), [host]);
  return <ResultBandHostContext.Provider value={value}>{children}</ResultBandHostContext.Provider>;
}

/** Mount point for portaled `ResultBand` instances inside a `ResultBandHostProvider`. */
export function ResultBandHost({ className }: { className?: string }) {
  const context = useContext(ResultBandHostContext);
  const hostRef = useRef<HTMLDivElement>(null);
  const setHost = context?.setHost;

  useLayoutEffect(() => {
    if (!setHost) return;
    setHost(hostRef.current);
    return () => setHost(null);
  }, [setHost]);

  if (!context) return null;
  return <div ref={hostRef} data-slot="result-band-host" className={cn("empty:hidden", className)} />;
}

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
  const hostContext = useContext(ResultBandHostContext);
  const portalHost = hostContext?.host ?? null;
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
  }, [outcome, heading, message, action, secondaryAction, portalHost]);

  const content = (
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

  return portalHost ? createPortal(content, portalHost) : content;
}
