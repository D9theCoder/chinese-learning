"use client";

import * as React from "react";
import { cn } from "cn";

/** Selected-state markers shared by buttons, Radix tabs, and navigation links. */
const selectedSelector =
  '[aria-pressed="true"], [aria-selected="true"], [aria-current]:not([aria-current="false"]), [data-state="active"]';

/**
 * Keeps a single indicator behind the selected child of `ref`. The indicator
 * glides to the new child with transforms; the first measurement is applied
 * without a transition so nothing slides in on mount.
 */
function useSlidingIndicator<T extends HTMLElement>() {
  const ref = React.useRef<T | null>(null);

  React.useLayoutEffect(() => {
    const group = ref.current;
    if (!group) return;
    let frame = 0;

    const measure = () => {
      const selected = group.querySelector<HTMLElement>(selectedSelector);
      if (!selected || selected.offsetParent === null) {
        group.removeAttribute("data-slide-ready");
        group.style.removeProperty("--slide-w");
        return;
      }
      // offset* ignores transforms, so the measurement is stable mid-animation.
      group.style.setProperty("--slide-x", `${selected.offsetLeft}px`);
      group.style.setProperty("--slide-y", `${selected.offsetTop}px`);
      group.style.setProperty("--slide-w", `${selected.offsetWidth}px`);
      group.style.setProperty("--slide-h", `${selected.offsetHeight}px`);
      if (!group.hasAttribute("data-slide-ready")) {
        // Let the first position land untransitioned, then enable gliding.
        frame = requestAnimationFrame(() => group.setAttribute("data-slide-ready", ""));
      }
    }

    measure();
    // Without ResizeObserver the selected option simply keeps its own fill.
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    const observed = new WeakSet<Element>();
    const observeChildren = () =>
      group.querySelectorAll("a, button, [role='tab']").forEach((child) => {
        if (observed.has(child)) return;
        observed.add(child);
        resize?.observe(child);
      })
    resize?.observe(group);
    observeChildren();
    const mutations = new MutationObserver((records) => {
      if (records.some((record) => record.type === "childList")) observeChildren();
      measure();
    })
    mutations.observe(group, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-pressed", "aria-selected", "aria-current", "data-state"],
    })
    void document.fonts?.ready.then(measure);
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      mutations.disconnect();
    }
  }, [])

  return ref;
}

function SlideIndicator() {
  return <span aria-hidden="true" data-slot="slide-indicator" className="slide-indicator" />
}

type SlidingGroupProps<T extends React.ElementType> = {
  as?: T;
  /** Draws the shared segmented-control frame (see app/styles/ui.css). */
  segmented?: boolean;
  ref?: React.Ref<HTMLElement>;
} & Omit<React.ComponentPropsWithoutRef<T>, "as">

/**
 * A row (or stack) of options whose selected one is marked by a gliding
 * indicator. Children keep their own semantics (aria-pressed, aria-current);
 * the indicator is decorative.
 */
function SlidingGroup<T extends React.ElementType = "div">({
  as,
  segmented,
  className,
  children,
  ref: outerRef,
  ...props
}: SlidingGroupProps<T>) {
  const Comp = (as ?? "div") as React.ElementType;
  const ref = useSlidingIndicator<HTMLElement>();
  const setRef = React.useCallback(
    (node: HTMLElement | null) => {
      ref.current = node;
      if (typeof outerRef === "function") return outerRef(node);
      if (outerRef) outerRef.current = node;
    },
    [ref, outerRef],
  );
  return (
    <Comp ref={setRef} data-slide-group="" data-segmented={segmented ? "" : undefined} className={cn(className)} {...props}>
      <SlideIndicator />
      {children}
    </Comp>
  );
}

export { SlidingGroup, SlideIndicator, useSlidingIndicator };
