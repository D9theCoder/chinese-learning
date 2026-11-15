"use client";

import type { ReactNode, RefObject } from "react";
import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";
import type { LearningSection, LessonLearningPlan } from "@/lib/lessons/curation";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { cn } from "cn";
import { T } from "@/components/ui/T";

/** Renders the section list for the active view, including collapsible groups. */
export function LessonBody({
  lesson,
  plan,
  mode,
  learningSectionById,
  availabilityClass,
  optionalDetails,
  onOptionalToggle,
  onOpenSource,
  renderSection,
  showExtras = true,
}: {
  lesson: LessonCorpus;
  plan: LessonLearningPlan;
  mode: "learning" | "source";
  learningSectionById: Map<string, LearningSection>;
  availabilityClass: string;
  optionalDetails: RefObject<HTMLDetailsElement | null>;
  onOptionalToggle: (open: boolean) => void;
  onOpenSource: () => void;
  renderSection: (section: Section, learningEntry?: LearningSection, core?: boolean) => ReactNode;
  /** False while stepping through core sections before the last one. */
  showExtras?: boolean;
}) {
  if (mode === "source") {
    return lesson.sections.length ? (
      lesson.sections.map((section) => renderSection(section))
    ) : (
      <Alert variant="warning" role="status">
        <T>No sections are supplied in this source record.</T>
      </Alert>
    );
  }
  return (
    <>
      {plan.core.map((item) =>
        renderSection(item.section, learningSectionById.get(item.section.id), true),
      )}
      {showExtras && (plan.unavailable.length > 0 || plan.excludedItems > 0) ? (
        <details className={cn(availabilityClass, "learning-availability")}>
          <summary>
            <T params={{ unavailable: plan.unavailable.length, items: plan.excludedItems }}>{"Source material outside Learning ({unavailable} unavailable, {items} items outside core study)"}</T>
          </summary>
          <p>
            <T>Optional/reference items and activities requiring unsupplied source materials stay outside core completion. Original source preserves the complete textbook record.</T>
          </p>
          {plan.unavailable.length ? (
            <ul>
              {plan.unavailable.map((item, index) => (
                <li key={`${item.sectionId}-${index}`}>
                  <strong>{item.title}</strong>: {item.reason}
                </li>
              ))}
            </ul>
          ) : null}
          <Button variant="secondary" onClick={onOpenSource}>
            <T>Open Original source</T>
          </Button>
        </details>
      ) : null}
      {!plan.core.length &&
      !plan.optional.length &&
      !plan.unavailable.length &&
      !plan.excludedItems ? (
        <Alert variant="info"><T>No core or optional material is available in Learning.</T></Alert>
      ) : null}
      {showExtras && plan.optional.length ? (
        <details
          className="my-6 mx-0 optional-practice"
          ref={optionalDetails}
          onToggle={(event) => {
            onOptionalToggle(event.currentTarget.open);
          }}
        >
          <summary><T params={{ count: plan.optional.length }}>{"Optional practice and reference ({count})"}</T></summary>
          {plan.optional.map((item) =>
            renderSection(item.section, learningSectionById.get(item.section.id)),
          )}
        </details>
      ) : null}
    </>
  );
}
