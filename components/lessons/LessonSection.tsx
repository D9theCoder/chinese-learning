"use client";

import { Seal } from "@/components/ui/seal";
import { BookmarkIcon } from "@/components/icons";
import type { SourceObject } from "@/lib/corpus/content";
import type { Section } from "@/lib/corpus/lesson.generated";
import type { LearningTranslations } from "@/lib/learning/translations";
import type { ReaderLayout } from "@/lib/storage/preferences";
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

const readerSectionHeadingClass =
  "mt-0 mb-3.5 mx-0 py-2.5 px-3.5 rounded-(--radius-control) bg-night text-on-night md:mb-5 md:py-3.5 md:px-4.5";

const sectionActionsClass =
  "flex justify-between gap-3 flex-wrap mt-6 pt-4 border-t border-t-vocabulary-border";

export function LessonSection({
  section,
  slideId,
  partIndex = 0,
  partCount = 1,
  sectionAudio,
  lessonNumber,
  layout = "paged",
  revision,
  translations,
  translatedTitle,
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
  slideId?: string;
  partIndex?: number;
  partCount?: number;
  sectionAudio?: SourceObject;
  lessonNumber: number;
  layout?: ReaderLayout;
  revision: string;
  translations?: LearningTranslations;
  translatedTitle?: string;
  hidden?: boolean;
  studied: boolean;
  flagged: boolean;
  marksLoading: boolean;
  marksError: boolean;
  pendingFlagId: string | null;
  onSaveSection: (id: string, complete?: boolean) => void;
  onToggleFlag: (id: string) => void;
}) {
  const t = useT();
  const domId = slideId ?? section.id;
  const returnTo = `/lessons/${lessonNumber}${layout === "full" ? "?view=source" : ""}#${domId}`;
  return (
    <LessonSectionShell
      id={domId}
      layout={layout}
      data-section-id={section.id}
      tabIndex={-1}
      hidden={hidden || undefined}
      data-section-type={section.type}
    >
      <div className={cn(readerSectionHeadingClass, "reader-section-heading")}>
        <div className="flex items-start flex-wrap gap-2 justify-between reader-section-title">
          <div className="min-w-0 grid gap-0.5">
            <span className="text-(length:--type-micro) uppercase tracking-wider text-on-night-muted">
              <T params={{ number: section.order }}>{"Section {number}"}</T>
              {partCount > 1
                ? ` · ${t("Part {part} of {total}", { part: partIndex + 1, total: partCount })}`
                : ""}
            </span>
            <h2 className="m-0">
              {section.title?.en ? (
                section.title.en
              ) : translatedTitle ? (
                <LearningTranslation lang="en">{translatedTitle}</LearningTranslation>
              ) : (
                section.type.replaceAll("_", " ")
              )}
            </h2>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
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
        </div>
        {section.title?.zh ? (
          <p lang="zh-Hans" className="small muted mt-1!">
            {section.title.zh}
          </p>
        ) : null}
      </div>
      <SectionRenderer
        section={section}
        lessonNumber={lessonNumber}
        sectionAudio={sectionAudio}
        revision={revision}
        translations={translations}
        returnTo={returnTo}
      />
      <div className={cn(sectionActionsClass, "section-actions")}>
        <div className="flex flex-wrap items-center gap-3">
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
          <Button
            variant={flagged ? "secondary" : "ghost"}
            size="lg"
            className={`min-h-11${flagged ? " study-flagged" : ""}`}
            aria-pressed={flagged}
            disabled={marksLoading || marksError || pendingFlagId !== null}
            onClick={() => onToggleFlag(section.id)}
          >
            <BookmarkIcon aria-hidden="true" />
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
