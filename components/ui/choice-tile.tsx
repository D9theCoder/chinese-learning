"use client";

import type { ComponentProps, ReactNode } from "react";
import { CheckIcon, CloseIcon } from "@/components/icons";
import { cn } from "cn";
import { useT } from "@/lib/i18n/LanguageProvider";

export type ChoiceTileState = "default" | "selected" | "correct" | "incorrect";

export type ChoiceTileProps = ComponentProps<"button"> & {
  state?: ChoiceTileState;
  variant?: "choice" | "tile";
  /** Optional keyboard hint (e.g. 1-4) shown ahead of the option text. */
  keyHint?: ReactNode;
};

/** Pressable control for answer choices and word-bank tiles.
 * Look and 3px collapsing bottom edge live in app/styles/ui.css. */
export function ChoiceTile({
  state = "default",
  variant = "choice",
  keyHint,
  type = "button",
  className,
  children,
  "aria-pressed": ariaPressed,
  "aria-description": ariaDescription,
  role,
  ...props
}: ChoiceTileProps) {
  const t = useT();
  const isRadio = role === "radio" || props["aria-checked"] !== undefined;
  const resolvedPressed =
    ariaPressed ?? (isRadio ? undefined : state === "selected" ? true : state === "default" ? false : undefined);
  const statusCue = state === "correct" ? t("Correct") : state === "incorrect" ? t("Not quite") : undefined;

  return (
    <button
      type={type}
      role={role}
      data-slot="choice-tile"
      data-icon-host=""
      data-state={state}
      data-variant={variant}
      aria-pressed={resolvedPressed}
      aria-description={ariaDescription ?? statusCue}
      className={cn("choice-tile", className)}
      {...props}
    >
      {keyHint !== undefined ? (
        <span className="choice-tile-key" aria-hidden="true">
          {keyHint}
        </span>
      ) : null}
      <span className="choice-tile-label">{children}</span>
      {state === "correct" ? (
        <CheckIcon aria-hidden="true" className="choice-tile-icon" />
      ) : state === "incorrect" ? (
        <CloseIcon aria-hidden="true" className="choice-tile-icon" />
      ) : null}
    </button>
  );
}
