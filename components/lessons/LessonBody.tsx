"use client";

import { useState, type ReactNode } from "react";
import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";
import type { ReaderLayout } from "@/lib/storage/preferences";
import type { LessonSlide } from "./lesson-slides";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { T } from "@/components/ui/T";

/** Renders the canonical lesson sections in either Paged slides or Full page layout.
 * A slide mounts when it is first opened and then stays mounted (hidden), so answers in
 * progress survive paging while a lesson costs only the slides the learner has seen. */
export function LessonBody({
  lesson,
  layout,
  slides,
  activeSlideId,
  renderSlide,
  renderFullSection,
}: {
  lesson: LessonCorpus;
  layout: ReaderLayout;
  slides: readonly LessonSlide[];
  activeSlideId: string;
  renderSlide: (slide: LessonSlide, hidden: boolean) => ReactNode;
  renderFullSection: (section: Section) => ReactNode;
}) {
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set([activeSlideId]));
  if (!opened.has(activeSlideId)) setOpened(new Set(opened).add(activeSlideId));
  if (!lesson.sections.length) {
    return (
      <Alert variant="warning" role="status">
        <T>No sections are supplied in this source record.</T>
      </Alert>
    );
  }
  if (layout === "full") {
    return <>{lesson.sections.map((section) => renderFullSection(section))}</>;
  }
  return (
    <>
      {slides
        .filter((slide) => slide.id === activeSlideId || opened.has(slide.id))
        .map((slide) => renderSlide(slide, slide.id !== activeSlideId))}
    </>
  );
}
