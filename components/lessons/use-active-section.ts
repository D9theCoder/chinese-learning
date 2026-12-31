"use client";

import { useEffect } from "react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { Section } from "@/lib/corpus/lesson.generated";
import type { ReaderLayout } from "@/lib/storage/preferences";
import type { Translate } from "@/lib/i18n/LanguageProvider";

/**
 * Tracks the visible section on scroll in Full page layout without fighting
 * manual minimap selections. Disabled in Paged layout where slide selection is explicit.
 */
export function useActiveSection({
  layout,
  sections,
  writeProgress,
  tStable,
  selectedSectionRef,
  setActiveSectionId,
  setMessage,
}: {
  layout: ReaderLayout;
  sections: readonly Section[];
  writeProgress: (id: string, toggleStudied?: boolean) => Promise<void>;
  tStable: Translate;
  selectedSectionRef: RefObject<string | null>;
  setActiveSectionId: Dispatch<SetStateAction<string>>;
  setMessage: Dispatch<SetStateAction<string>>;
}) {
  useEffect(() => {
    if (
      selectedSectionRef.current &&
      !sections.some((section) => section.id === selectedSectionRef.current)
    ) {
      selectedSectionRef.current = null;
    }
  }, [sections, selectedSectionRef]);

  useEffect(() => {
    if (layout !== "full" || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unlockTimer: ReturnType<typeof setTimeout> | undefined;
    let pendingId: string | null = null;

    const activate = (id: string) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (selectedSectionRef.current) return;
        setActiveSectionId(id);
        void writeProgress(id).catch(() =>
          setMessage(tStable("Progress could not be saved. Check that this browser can save site data.")),
        );
      }, 250);
    };

    const scheduleUnlockCheck = () => {
      clearTimeout(unlockTimer);
      unlockTimer = setTimeout(() => {
        const lockedId = selectedSectionRef.current;
        if (!lockedId) return;
        const lockedEl = document.getElementById(lockedId);
        const vh = window.innerHeight || 800;
        const rect = lockedEl?.getBoundingClientRect();
        const inBand = rect ? rect.top < vh * 0.35 && rect.bottom > vh * 0.15 : false;
        if (!inBand) {
          selectedSectionRef.current = null;
          if (pendingId) {
            const nextId = pendingId;
            pendingId = null;
            activate(nextId);
          }
        }
      }, 450);
    };

    const onScroll = () => {
      if (selectedSectionRef.current && pendingId) scheduleUnlockCheck();
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        if (selectedSectionRef.current) {
          const selected = entries.find((entry) => entry.target.id === selectedSectionRef.current);
          if (selected && !selected.isIntersecting) {
            selectedSectionRef.current = null;
            clearTimeout(unlockTimer);
          } else {
            const other = entries.find((item) => item.isIntersecting && item.target.id !== selectedSectionRef.current);
            if (other) {
              pendingId = other.target.id;
              scheduleUnlockCheck();
            }
            return;
          }
        }
        const entry = entries.find((item) => item.isIntersecting);
        if (!entry) return;
        pendingId = null;
        activate(entry.target.id);
      },
      { rootMargin: "-15% 0px -65% 0px", threshold: 0 },
    );
    for (const section of sections) {
      const target = document.getElementById(section.id);
      if (target) observer.observe(target);
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
      clearTimeout(timer);
      clearTimeout(unlockTimer);
    };
  }, [layout, sections, writeProgress, tStable, selectedSectionRef, setActiveSectionId, setMessage]);
}
