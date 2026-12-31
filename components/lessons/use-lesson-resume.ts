"use client";

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { db } from "@/lib/storage/db.client";
import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";
import type { Translate } from "@/lib/i18n/LanguageProvider";

/**
 * The reader has two resume mechanisms that only share a name:
 *
 * - `?resumeStudy` restores the place saved by the navigation hub
 *   (`db.studyDestinations`, `id: "lesson"`) as the reader opens. It only moves
 *   the active section/slide without reading or writing lesson progress.
 * - `?resume` restores the last section recorded in lesson progress
 *   (`db.lessonProgress.lastSectionId`), marks that section as selected so the
 *   active-section observer leaves it alone, and scrolls to it.
 */

export function useResumeStudyPlace({
  lesson,
  tStable,
  onSelectSection,
  setMessage,
}: {
  lesson: LessonCorpus;
  tStable: Translate;
  onSelectSection: (sectionId: string) => void;
  setMessage: (message: string) => void;
}) {
  const [navigationReady, setNavigationReady] = useState(false);
  const selectRef = useRef(onSelectSection);

  useEffect(() => {
    selectRef.current = onSelectSection;
  }, [onSelectSection]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        if (new URLSearchParams(window.location.search).has("resumeStudy")) {
          const saved = await db.studyDestinations.get("lesson");
          if (
            active &&
            saved?.itemId &&
            lesson.sections.some((section) => section.id === saved.itemId)
          ) {
            selectRef.current(saved.itemId);
          }
        }
      } catch {
        if (active) setMessage(tStable("Your saved place could not be read. Check that this browser allows site data."));
      } finally {
        if (active) setNavigationReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [lesson.id, lesson.sections, tStable, setMessage]);
  return navigationReady;
}

export function useResumeProgress({
  lesson,
  tStable,
  selectedSectionRef,
  onSelectSection,
  setMessage,
}: {
  lesson: LessonCorpus;
  tStable: Translate;
  selectedSectionRef: RefObject<string | null>;
  onSelectSection: (sectionId: string) => void;
  setMessage: (message: string) => void;
}) {
  const [resumeTarget, setResumeTarget] = useState<string | null>(null);
  const selectRef = useRef(onSelectSection);

  useEffect(() => {
    selectRef.current = onSelectSection;
  }, [onSelectSection]);

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("resume")) return;
    let cancelled = false;
    // "Open lessons where I left off" (Settings) can turn resuming off.
    void Promise.all([db.lessonProgress.get(lesson.id), db.preferences.get("resumeLessons").catch(() => undefined)])
      .then(([saved, resumePreference]) => {
        if (
          cancelled ||
          resumePreference?.value === false ||
          !saved ||
          !lesson.sections.some((section) => section.id === saved.lastSectionId)
        )
          return;
        const id = saved.lastSectionId;
        selectedSectionRef.current = id;
        selectRef.current(id);
        setResumeTarget(id);
      })
      .catch(() => {
        if (!cancelled) setMessage(tStable("Progress could not be read. Check that this browser allows site data."));
      });
    return () => {
      cancelled = true;
    };
  }, [lesson.id, lesson.sections, tStable, selectedSectionRef, setMessage]);
  return resumeTarget;
}

/** Scrolls once to a section restored by `?resume`, after preferences and target visibility are ready. */
export function useResumeScroll({
  resumeTarget,
  sections,
  activeSlideId,
  ready = true,
}: {
  resumeTarget: string | null;
  sections: readonly Section[];
  activeSlideId: string;
  ready?: boolean;
}) {
  const scrolledResumeTarget = useRef<string | null>(null);
  useEffect(() => {
    if (
      !ready ||
      !resumeTarget ||
      scrolledResumeTarget.current === resumeTarget ||
      !sections.some((section) => section.id === resumeTarget)
    )
      return;
    const element = document.getElementById(resumeTarget);
    if (!element || element.hidden) return;
    element.scrollIntoView({ block: "start", behavior: "instant" });
    scrolledResumeTarget.current = resumeTarget;
  }, [ready, resumeTarget, sections, activeSlideId]);
}
