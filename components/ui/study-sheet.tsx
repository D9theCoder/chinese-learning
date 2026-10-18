"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";

type EscapeHandler = NonNullable<ComponentProps<typeof SheetContent>["onEscapeKeyDown"]>;

/** Preserve early Escape dismissal without modifying the registry primitive. */
export function StudySheet({
  open,
  onEscapeKeyDown,
  ...props
}: ComponentProps<typeof Sheet> & { onEscapeKeyDown?: EscapeHandler }) {
  const openRef = useRef(Boolean(open));
  const onEscapeKeyDownRef = useRef(onEscapeKeyDown);
  useEffect(() => {
    openRef.current = Boolean(open);
    onEscapeKeyDownRef.current = onEscapeKeyDown;
  }, [open, onEscapeKeyDown]);

  // Radix attaches its dismissal listener after content mounts. Keep a capture
  // listener across openings so Escape during that mount window still closes it.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || !openRef.current) return;
      const handler = onEscapeKeyDownRef.current;
      if (!handler) return;
      const synthetic = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      });
      handler(synthetic);
      if (synthetic.defaultPrevented) event.preventDefault();
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  return <Sheet open={open} {...props} />;
}
