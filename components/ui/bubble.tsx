"use client";

import { useRef, useState, type ReactNode } from "react";
import { CloseIcon, InfoIcon } from "@/components/icons";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/lib/i18n/LanguageProvider";

export type BubbleProps = {
  /** Visible attribution label distinct from source text (defaults to "Study tip"). */
  attribution?: ReactNode;
  /** Accessible name for the trigger control (defaults to "Study tip"). */
  label?: string;
  /** Optional visible text inside the trigger button beside the icon. */
  triggerLabel?: ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
};

/** Dismissible study-tip popover triggered on tap/click (never hover-only). */
export function Bubble({
  attribution,
  label,
  triggerLabel,
  align = "center",
  side = "top",
  open: controlledOpen,
  onOpenChange,
  className,
  contentClassName,
  children,
}: BubbleProps) {
  const t = useT();
  const [internalOpen, setInternalOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  function setOpen(next: boolean) {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  }

  function dismiss() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  const accessibleLabel = label ?? (triggerLabel ? undefined : t("Study tip"));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          ref={triggerRef}
          type="button"
          variant="outline"
          size={triggerLabel ? "sm" : "icon"}
          data-slot="bubble-trigger"
          aria-label={accessibleLabel}
          className={cn("bubble-trigger", className)}
        >
          <InfoIcon aria-hidden="true" />
          {triggerLabel ? <span>{triggerLabel}</span> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align={align}
        side={side}
        sideOffset={8}
        collisionPadding={16}
        className={cn("bubble-content", contentClassName)}
      >
        <div className="bubble-header">
          <span data-slot="bubble-attribution" className="bubble-attribution">
            {attribution ?? t("Study tip")}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            data-slot="bubble-close"
            className="bubble-close"
            aria-label={t("Close study tip")}
            onClick={dismiss}
          >
            <CloseIcon aria-hidden="true" />
          </Button>
        </div>
        <div className="bubble-body">{children}</div>
      </PopoverContent>
    </Popover>
  );
}
