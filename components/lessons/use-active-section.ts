"use client";

import { useEffect } from "react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { Section } from "@/lib/corpus/lesson.generated";
import type { Translate } from "@/lib/i18n/LanguageProvider";

/**
 * Keeps minimap selection from fighting the observer: a section chosen from the
 * map stays selected until it leaves the viewport, then ordinary scroll
 * tracking resumes.
 */
export function useActiveSection({
  visibleSections,
  writeProgress,
  tStable,
  selectedSectionRef,
  setActive,
  setMessage,
}: {
  visibleSections: Section[];
  writeProgress: (id: string, toggleStudied?: boolean) => Promise<void>;
  tStable: Translate;
  selectedSectionRef: RefObject<string | null>;
  setActive: Dispatch<SetStateAction<string>>;
  setMessage: Dispatch<SetStateAction<string>>;
}) {
  useEffect(() => {
    if (selectedSectionRef.current && !visibleSections.some((section) => section.id === selectedSectionRef.current))
      selectedSectionRef.current = null;
  }, [visibleSections, selectedSectionRef]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (selectedSectionRef.current) {
          const selected = entries.find((entry) => entry.target.id === selectedSectionRef.current);
          if (!selected || selected.isIntersecting) return;
          selectedSectionRef.current = null;
        }
        const entry = entries.find((item) => item.isIntersecting);
        if (!entry) return;
        clearTimeout(timer!);
        timer = setTimeout(() => {
          if (selectedSectionRef.current) return;
          const id = entry.target.id;
          setActive(id);
          void writeProgress(id).catch(() =>
            setMessage(tStable("Progress could not be saved. Check browser storage.")),
          );
        }, 250);
      },
      { rootMargin: "-15% 0px -65% 0px", threshold: 0 },
    );
    for (const section of visibleSections) {
      const target = document.getElementById(section.id);
      if (target) observer.observe(target);
    }
    return () => {
      observer.disconnect();
      clearTimeout(timer!);
    };
  }, [visibleSections, writeProgress, tStable, selectedSectionRef, setActive, setMessage]);
}
