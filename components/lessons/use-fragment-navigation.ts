"use client";

import { useEffect } from "react";
import type { RefObject } from "react";

/** Scrolls to and highlights the section named by the URL fragment. */
export function useFragmentNavigation({
  lessonId,
  mode,
  routeQuery,
  reader,
}: {
  lessonId: string;
  mode: "learning" | "source";
  routeQuery: string;
  reader: RefObject<HTMLElement | null>;
}) {
  useEffect(() => {
    let frame = 0;
    let highlighted: HTMLElement | null = null;
    function resolveFragment(behavior: ScrollBehavior) {
      cancelAnimationFrame(frame);
      highlighted?.removeAttribute("data-source-target");
      highlighted = null;
      let id: string;
      try {
        id = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return;
      }
      const target = document.getElementById(id);
      if (!target || !reader.current?.contains(target)) return;
      // Includes optional exercises and source-reference disclosures.
      for (let parent = target.parentElement; parent; parent = parent.parentElement) {
        if (parent instanceof HTMLDetailsElement) parent.open = true;
        if (parent === reader.current) break;
      }
      if (id.startsWith("source-")) {
        highlighted = target;
        target.setAttribute("data-source-target", "");
      }
      frame = requestAnimationFrame(() => target.scrollIntoView({ block: "start", behavior }));
    }
    // A direct load lands on its section instantly; later fragment changes use
    // the reader's smooth scroll behavior so map jumps read as movement.
    resolveFragment("instant");
    const fragmentChanged = () => resolveFragment("auto");
    window.addEventListener("hashchange", fragmentChanged);
    window.addEventListener("popstate", fragmentChanged);
    return () => {
      cancelAnimationFrame(frame);
      highlighted?.removeAttribute("data-source-target");
      window.removeEventListener("hashchange", fragmentChanged);
      window.removeEventListener("popstate", fragmentChanged);
    };
  }, [lessonId, mode, routeQuery, reader]);
}

/** Lets fragment navigation use the reader's smooth scrolling. */
export function useReaderSmoothScroll() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("reader-smooth-scroll");
    return () => root.classList.remove("reader-smooth-scroll");
  }, []);
}
