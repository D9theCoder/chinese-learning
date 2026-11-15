"use client";

import { Seal } from "@/components/ui/seal";
import { Bookmark } from "lucide-react";
import type { Section } from "@/lib/corpus/lesson.generated";
import type { LearningSection } from "@/lib/lessons/curation";
import type { LearningTranslations } from "@/lib/learning/translations";
import { SectionRenderer } from "./SectionRenderer";
import { SourceDetails } from "@/components/source/SourceDetails";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";
import { studyState } from "@/components/ui/study-state";
import { LessonSectionShell } from "@/components/source/LessonSectionShell";
import { LearningTranslation } from "@/components/source/LearningTranslation";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

const readerSectionHeadingClass = "mt-0 mb-5.5 mx-0 py-3.5 px-4.5 rounded-(--radius-control) bg-night text-on-night";

const sectionActionsClass =
  "flex justify-between gap-3 flex-wrap mt-6 pt-4 border-t border-t-border border-t-vocabulary-border";

export function LessonSection({
  section,
  lessonNumber,
  mode,
  revision,
  translations,
  translatedTitle,
  learningEntry,
  core = false,
  hidden = false,
  studied,
  flagged,
  marksLoading,
  marksError,
  pendingFlagId,
  onSaveSection,
  onToggleFlag,
}: {
  section: Section;
  lessonNumber: number;
  mode: "learning" | "source";
  revision: string;
  translations: LearningTranslations;
  translatedTitle?: string;
  /** One-section-at-a-time reading keeps the others in the document, hidden. */
  hidden?: boolean;
  learningEntry?: LearningSection;
  core?: boolean;
  studied: boolean;
  flagged: boolean;
  marksLoading: boolean;
  marksError: boolean;
  pendingFlagId: string | null;
  onSaveSection: (id: string, complete?: boolean) => void;
  onToggleFlag: (id: string) => void;
}) {
  const t = useT();
  const returnTo = `/lessons/${lessonNumber}${mode === "source" ? "?view=source" : ""}#${section.id}`;
  return (
    <LessonSectionShell
      id={section.id}
      tabIndex={-1}
      hidden={hidden || undefined}
      data-section-type={section.type}
    >
      <div className={cn(readerSectionHeadingClass, "reader-section-heading")}>
        <div className="flex items-start flex-wrap gap-2 justify-between reader-section-title">
          <h2>
            {section.title?.en ? (
              section.title.en
            ) : translatedTitle ? (
              <LearningTranslation
                lang="en"
              >
                {translatedTitle}
              </LearningTranslation>
            ) : (
              section.type.replaceAll("_", " ")
            )}
          </h2>
          {studied ? <Seal data-size="sm" /> : null}
          {studied || flagged ? (
            <Badge
              variant="secondary"
              className={`${studyState()} study-state${flagged ? " study-flagged" : ""}`}
              data-state={flagged ? "practiced" : "perfect"}
            >
              {flagged && studied ? t("Flagged · studied") : flagged ? t("Flagged") : t("Studied")}
            </Badge>
          ) : null}
        </div>
        {section.title?.zh ? (
          <p lang="zh-Hans" className="small muted">
            {section.title.zh}
          </p>
        ) : null}
      </div>
      {learningEntry?.note ? <p className="small muted">{learningEntry.note}</p> : null}
      {learningEntry?.excludedCount && !learningEntry.note ? (
        <p className="small muted">
          <T>Some source items are outside core study; Original source retains the complete record.</T>
        </p>
      ) : null}
      <SectionRenderer
        section={section}
        revision={revision}
        learning={mode === "learning"}
        translations={mode === "learning" ? translations : undefined}
        referenceEntries={mode === "learning" ? learningEntry?.referenceEntries : undefined}
        returnTo={returnTo}
      />
      {mode === "learning" && learningEntry?.optionalExercises?.length ? (
        <details className="my-6 mx-0 optional-practice">
          <summary><T params={{ count: learningEntry.optionalExercises.length }}>{"Optional exercises ({count})"}</T></summary>
          <SectionRenderer
            section={{
              ...section,
              content: { exercises: learningEntry.optionalExercises },
            }}
            revision={revision}
            learning
            translations={translations}
          />
        </details>
      ) : null}
      <div className={cn(sectionActionsClass, "section-actions")}>
        <div className="flex flex-wrap items-center gap-3">
          {mode === "learning" && core ? (
            <Button
              variant="secondary"
              size="lg"
              className={studied ? cn(studyState(), "study-state") : undefined}
              data-state={studied ? "perfect" : undefined}
              data-study-action="studied"
              aria-pressed={studied}
              onClick={() => onSaveSection(section.id, true)}
            >
              {studied ? t("Studied · undo") : t("Mark studied")}
            </Button>
          ) : null}
          <Button
            variant={flagged ? "secondary" : "ghost"}
            size="lg"
            className={`min-h-11${flagged ? " study-flagged" : ""}`}
            aria-pressed={flagged}
            disabled={marksLoading || marksError || pendingFlagId !== null}
            onClick={() => onToggleFlag(section.id)}
          >
            <Bookmark aria-hidden="true" />
            {flagged ? t("Remove flag") : t("Flag for later")}
          </Button>
        </div>
        <SourceDetails
          source={section.source}
          verification={section.verification}
          content={section.content}
          id={section.id}
        />
      </div>
    </LessonSectionShell>
  );
}
