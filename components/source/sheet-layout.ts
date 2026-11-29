"use client";
import { useLayoutEffect, useState, useSyncExternalStore, type RefObject } from "react";

/**
 * A phone-width viewport too short for the whole word sheet. Below it the
 * sheet pages its content (word, examples, lessons) instead of scrolling,
 * because DESIGN.md forbids a sheet that scrolls.
 */
const compactQuery = "(max-width: 759px) and (max-height: 760px)";

const hasMatchMedia = () => typeof window !== "undefined" && typeof window.matchMedia === "function";

function subscribe(onChange: () => void) {
  if (!hasMatchMedia()) return () => undefined;
  const list = window.matchMedia(compactQuery);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
}

export function useCompactSheet() {
  return useSyncExternalStore(
    subscribe,
    () => hasMatchMedia() && window.matchMedia(compactQuery).matches,
    () => false,
  );
}

/**
 * True once the sheet's content has been found taller than the sheet (any
 * viewport, any word), for the entry named by `resetKey`. The caller then pages
 * its content instead of letting the sheet scroll. It stays true until the key
 * changes, so paging never flickers back as pages get shorter. Measured in a
 * layout effect: the overflowing layout is replaced before it is ever painted.
 */
export function useSheetOverflow(ref: RefObject<HTMLElement | null>, resetKey: string, enabled: boolean) {
  const [found, setFound] = useState<string | null>(null);
  const overflowed = found === resetKey;
  // Deliberately runs after every render: the sheet's height changes as examples load and pages swap.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const element = ref.current;
    if (!enabled || !element || overflowed) return;
    if (element.scrollHeight > element.clientHeight + 1) setFound(resetKey);
  });
  return overflowed;
}

/**
 * On the examples page of a short sheet: true once two examples are still taller
 * than the sheet, so the page shows the first one instead of scrolling.
 */
export function useTrimmedExamples(ref: RefObject<HTMLElement | null>, active: boolean, key: string) {
  const [trimmed, setTrimmed] = useState<string | null>(null);
  // Same as above: measured before paint after every render, and it can only turn on once per word.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const element = ref.current;
    if (!active || !element || trimmed === key) return;
    if (element.scrollHeight > element.clientHeight + 1) setTrimmed(key);
  });
  return trimmed === key;
}

/**
 * The bottom sheet used for a word's details (search, the lesson reader and the
 * Express word list). Phone: full width, 16px top corners. From 760px: a centred
 * panel sized to its content, never a banner across the rail. It sits at z-index
 * 51, above its 50 overlay. `!` is needed because unlayered rules in base.css
 * would otherwise beat these utilities.
 */
export const wordSheetClass =
  "fixed bottom-0 left-0 right-0 bg-card z-[51] pt-7.5 pb-[max(24px,_env(safe-area-inset-bottom))] px-6 rounded-t-(--radius) rounded-b-none max-h-[85dvh] overflow-y-auto overflow-x-hidden [animation:sheet-in_var(--motion-sheet-enter)_var(--motion-ease-out)_both] block border-0 [box-shadow:none] data-[state=closed]:[animation-name:sheet-out] data-[state=closed]:[animation-duration:var(--motion-sheet-exit)] data-[state=closed]:[animation-timing-function:var(--motion-ease-in)] data-[state=closed]:pointer-events-none md:bottom-7.5 md:left-0 md:right-0 md:mx-auto md:w-[min(500px,_calc(100vw_-_48px))] md:rounded-(--radius)";

/** The 44px close control in the sheet's top-right corner. */
export const wordSheetCloseClass =
  "absolute right-4 top-4 min-w-11 min-h-11 border-0 bg-transparent text-primary inline-flex items-center justify-center p-0";

/** In-sheet writing practice: a six-column grid that base.css's `.sheet-writing` rules lay out on one screen. */
export const wordSheetWritingClass = "mt-1 grid [grid-template-columns:repeat(6,_minmax(0,_1fr))] gap-1.5 sheet-writing";
