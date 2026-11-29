"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { ReaderLayout } from "@/lib/storage/preferences";
import { findSlideForFragment, type LessonSlide } from "./lesson-slides";

/** Resolves URL fragments to the right slide (when paged), scrolls to the target, and highlights `#source-*` items. */
export function useFragmentNavigation({
  lessonId,
  layout,
  slides,
  activeSlideId,
  onSelectSlide,
  routeQuery,
  practiceId,
  reader,
}: {
  lessonId: string;
  layout: ReaderLayout;
  slides: readonly LessonSlide[];
  activeSlideId: string;
  onSelectSlide: (slideId: string, sectionId: string) => void;
  routeQuery: string;
  practiceId?: string | null;
  reader: RefObject<HTMLElement | null>;
}) {
  const activeSlideIdRef = useRef(activeSlideId);
  const onSelectSlideRef = useRef(onSelectSlide);
  const pendingRef = useRef<{ id: string; behavior: ScrollBehavior } | null>(null);
  const highlightedRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef(0);

  useEffect(() => {
    activeSlideIdRef.current = activeSlideId;
    onSelectSlideRef.current = onSelectSlide;
  }, [activeSlideId, onSelectSlide]);

  const clearHighlight = useCallback(() => {
    cancelAnimationFrame(frameRef.current);
    highlightedRef.current?.removeAttribute("data-source-target");
    highlightedRef.current = null;
  }, []);

  const revealDomTarget = useCallback(
    (id: string, behavior: ScrollBehavior) => {
      const target = document.getElementById(id);
      if (!target || !reader.current?.contains(target)) return;
      for (let parent = target.parentElement; parent; parent = parent.parentElement) {
        if (parent instanceof HTMLDetailsElement) parent.open = true;
        if (parent === reader.current) break;
      }
      if (id.startsWith("source-")) {
        highlightedRef.current = target;
        target.setAttribute("data-source-target", "");
      }
      frameRef.current = requestAnimationFrame(() =>
        target.scrollIntoView({ block: "start", behavior }),
      );
    },
    [reader],
  );

  useEffect(() => {
    function resolveFragment(behavior: ScrollBehavior) {
      clearHighlight();
      pendingRef.current = null;
      let id: string;
      try {
        id = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return;
      }
      if (!id && practiceId) id = `source-${practiceId}`;
      if (!id) return;
      if (layout === "paged") {
        const slide = findSlideForFragment(slides, id);
        if (slide && slide.id !== activeSlideIdRef.current) {
          pendingRef.current = { id, behavior };
          onSelectSlideRef.current(slide.id, slide.sectionId);
          return;
        }
      }
      revealDomTarget(id, behavior);
    }

    resolveFragment("instant");
    const fragmentChanged = () => resolveFragment("auto");
    window.addEventListener("hashchange", fragmentChanged);
    window.addEventListener("popstate", fragmentChanged);
    return () => {
      clearHighlight();
      pendingRef.current = null;
      window.removeEventListener("hashchange", fragmentChanged);
      window.removeEventListener("popstate", fragmentChanged);
    };
  }, [lessonId, layout, slides, routeQuery, practiceId, clearHighlight, revealDomTarget]);

  useEffect(() => {
    const pending = pendingRef.current;
    if (!pending) return;
    // This also runs on the very commit that asked for the slide, before it shows:
    // keep waiting, or the target has no box to scroll to.
    const slide = layout === "paged" ? findSlideForFragment(slides, pending.id) : null;
    if (slide && slide.id !== activeSlideId) return;
    pendingRef.current = null;
    revealDomTarget(pending.id, pending.behavior);
  }, [activeSlideId, layout, slides, revealDomTarget]);
}

/** Lets fragment navigation use the reader's smooth scrolling. */
export function useReaderSmoothScroll() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("reader-smooth-scroll");
    return () => root.classList.remove("reader-smooth-scroll");
  }, []);
}
