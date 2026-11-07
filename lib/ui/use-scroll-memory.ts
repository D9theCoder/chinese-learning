"use client";
import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Ephemeral navigation state only; never stored with learner records. */
export function useScrollMemory(ready: boolean) {
  const route = `${usePathname()}?${useSearchParams()}`;
  const restored = useRef<string | null>(null);
  useEffect(() => {
    const key = `express-scroll:${route}`;
    function save() {
      try { sessionStorage.setItem(key, String(window.scrollY)); } catch { /* Storage is optional. */ }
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
    let position = 0;
    try { position = Number(sessionStorage.getItem(`express-scroll:${route}`)) || 0; } catch { /* Storage is optional. */ }
    if (position > 0) {
      const frame = requestAnimationFrame(() => window.scrollTo({ top: position, behavior: "instant" }));
      return () => cancelAnimationFrame(frame);
    }
  }, [ready, route]);
}
