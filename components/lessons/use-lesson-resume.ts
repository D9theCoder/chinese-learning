"use client";

import { useEffect, useRef, useState } from "react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import { db } from "@/lib/storage/db.client";
import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";
import type { LessonLearningPlan } from "@/lib/lessons/curation";
import type { Translate } from "@/lib/i18n/LanguageProvider";

/**
 * The reader has two resume mechanisms that only share a name:
 *
 * - `?resumeStudy` restores the place saved by the navigation hub
 *   (`db.studyDestinations`, `id: "lesson"`) as the reader opens. It only moves
 *   the active section and reveals optional material; it never reads or writes
 *   lesson progress and never changes the mode.
 * - `?resume` restores the last section recorded in lesson progress
 *   (`db.lessonProgress.lastSectionId`), marks that section as selected so the
 *   active-section observer leaves it alone, switches to Learning or Original
 *   source to match the saved section, and scrolls to it.
 *
 * They stay separate because their store, mode handling and return values differ.
 */

export function useResumeStudyPlace({
  lesson,
  plan,
  tStable,
  setActive,
  setOptionalOpen,
  setMessage,
}: {
  lesson: LessonCorpus;
  plan: LessonLearningPlan;
  tStable: Translate;
  setActive: Dispatch<SetStateAction<string>>;
  setOptionalOpen: Dispatch<SetStateAction<boolean>>;
  setMessage: Dispatch<SetStateAction<string>>;
}) {
  const [navigationReady, setNavigationReady] = useState(false);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        if (new URLSearchParams(window.location.search).has("resumeStudy")) {
          const saved = await db.studyDestinations.get("lesson");
          if (active && saved?.itemId && lesson.sections.some((section) => section.id === saved.itemId)) {
            setActive(saved.itemId);
            if (plan.optional.some((item) => item.section.id === saved.itemId)) setOptionalOpen(true);
          }
        }
      } catch {
        if (active) setMessage(tStable("Your saved place could not be read. Check browser storage."));
      } finally {
        if (active) setNavigationReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [lesson.id, lesson.sections, plan, tStable, setActive, setOptionalOpen, setMessage]);
  return navigationReady;
}

export function useResumeProgress({
  lesson,
  plan,
  tStable,
  selectedSectionRef,
  setActive,
  setMode,
  setOptionalOpen,
  setResumeNotice,
  setMessage,
}: {
  lesson: LessonCorpus;
  plan: LessonLearningPlan;
  tStable: Translate;
  selectedSectionRef: RefObject<string | null>;
  setActive: Dispatch<SetStateAction<string>>;
  setMode: Dispatch<SetStateAction<"learning" | "source">>;
  setOptionalOpen: Dispatch<SetStateAction<boolean>>;
  setResumeNotice: Dispatch<SetStateAction<string>>;
  setMessage: Dispatch<SetStateAction<string>>;
}) {
  const [resumeTarget, setResumeTarget] = useState<string | null>(null);
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("resume")) return;
    let cancelled = false;
    void db.lessonProgress
      .get(lesson.id)
      .then((saved) => {
        if (cancelled || !saved || !lesson.sections.some((section) => section.id === saved.lastSectionId))
          return;
        const id = saved.lastSectionId;
        selectedSectionRef.current = id;
        setActive(id);
        setResumeTarget(id);
        if (plan.core.some((item) => item.section.id === id)) {
          setMode("learning");
        } else if (plan.optional.some((item) => item.section.id === id)) {
          setMode("learning");
          setOptionalOpen(true);
        } else {
          setMode("source");
          setResumeNotice("Your saved position is outside Learning; Original source is open.");
        }
      })
      .catch(() => {
        if (!cancelled) setMessage(tStable("Progress could not be read. Check browser storage."));
      });
    return () => {
      cancelled = true;
    };
  }, [lesson.id, lesson.sections, plan, tStable, selectedSectionRef, setActive, setMode, setOptionalOpen, setResumeNotice, setMessage]);
  return resumeTarget;
}

/** Scrolls once to a section restored by `?resume`, after it becomes visible. */
export function useResumeScroll({
  resumeTarget,
  visibleSections,
}: {
  resumeTarget: string | null;
  visibleSections: Section[];
}) {
  const scrolledResumeTarget = useRef<string | null>(null);
  useEffect(() => {
    if (
      !resumeTarget ||
      scrolledResumeTarget.current === resumeTarget ||
      !visibleSections.some((section) => section.id === resumeTarget)
    )
      return;
    // Resume lands immediately; only in-page section jumps animate.
    document.getElementById(resumeTarget)?.scrollIntoView({ block: "start", behavior: "instant" });
    scrolledResumeTarget.current = resumeTarget;
  }, [resumeTarget, visibleSections]);
}
