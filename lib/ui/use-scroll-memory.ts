"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** The saved offset, and the anchor it was measured from when the page marks any. */
function savedPosition(route: string) {
  let value = "";
  try {
    value = sessionStorage.getItem(`express-scroll:${route}`) ?? "";
  } catch {
    /* Storage is optional. */
  }
  const [y, anchor, offset] = value.split("|");
  return { y: Number(y) || 0, anchor, offset: Number(offset) || 0 };
}

/**
 * Where the page is: its offset and, for a page that marks sections with
 * `data-scroll-anchor`, the distance into the section at the top of the screen.
 * The second survives off-screen sections whose heights are only estimates.
 */
function currentPosition() {
  let marked: Element | undefined;
  for (const element of document.querySelectorAll("[data-scroll-anchor][id]")) {
    if (element.getBoundingClientRect().top <= 0) marked = element;
  }
  return marked ? `${window.scrollY}|${marked.id}|${-marked.getBoundingClientRect().top}` : String(window.scrollY);
}

/**
 * Ephemeral navigation state only; never stored with learner records.
 * Returns true while a saved position is still waiting to be restored, so a
 * long page can keep every part at its true height until then.
 */
export function useScrollMemory(ready: boolean) {
  const route = `${usePathname()}?${useSearchParams()}`;
  const restored = useRef<string | null>(null);
  const [restoring, setRestoring] = useState(() => savedPosition(route).y > 0);
  useEffect(() => {
    const key = `express-scroll:${route}`;
    function save() {
      try { sessionStorage.setItem(key, currentPosition()); } catch { /* Storage is optional. */ }
    }
    function leaving(event: MouseEvent) {
      if (event.target instanceof Element && event.target.closest("a[href]")) save();
    }
    document.addEventListener("click", leaving, true);
    window.addEventListener("pagehide", save);
    return () => {
      document.removeEventListener("click", leaving, true);
      window.removeEventListener("pagehide", save);
    };
  }, [route]);
  useEffect(() => {
    if (!ready || restored.current === route) return;
    restored.current = route;
    const { y, anchor, offset } = savedPosition(route);
    if (y > 0) {
      let frame = requestAnimationFrame(() => {
        const marked = anchor ? document.getElementById(anchor) : null;
        const top = marked ? marked.getBoundingClientRect().top + window.scrollY + offset : y;
        window.scrollTo({ top, behavior: "instant" });
        // One more frame, so the page has painted there before anything changes height.
        frame = requestAnimationFrame(() => setRestoring(false));
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [ready, route]);
  return restoring;
}
