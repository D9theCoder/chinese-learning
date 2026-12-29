"use client";

import { BookmarkIcon, CheckIcon } from "@/components/icons";
import type { SourceObject } from "@/lib/corpus/content";
import type { Section } from "@/lib/corpus/lesson.generated";
import type { LearningTranslations } from "@/lib/learning/translations";
import type { ReaderLayout } from "@/lib/storage/preferences";
import { SectionRecordingNotice, SectionRenderer, SectionVoiceButton } from "./SectionRenderer";
import { SourceDetails } from "@/components/source/SourceDetails";
import { Button } from "@/components/ui/button";
import { StatusMark } from "@/components/ui/status-mark";
import { cn } from "cn";
import { studyState } from "@/components/ui/study-state";
import { LessonSectionShell } from "@/components/source/LessonSectionShell";
import { LearningTranslation } from "@/components/source/LearningTranslation";
import { useT } from "@/lib/i18n/LanguageProvider";
import { sectionTypeLabel } from "@/lib/lessons/hidden-sections";
import { lessonPath } from "@/lib/corpus/ids";

const readerSectionHeadingClass = "mt-0 mb-4 mx-0";

const sectionActionsClass = "flex justify-between gap-3 flex-wrap mt-6";

export function LessonSection({
  section,
  slideId,
  partIndex = 0,
  partCount = 1,
  sectionAudio,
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
  practiceId,
  onSaveSection,
  onToggleFlag,
}: {
  section: Section;
  slideId?: string;
  partIndex?: number;
  partCount?: number;
  sectionAudio?: SourceObject;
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
  practiceId?: string | null;
  onSaveSection: (id: string, complete?: boolean) => void;
  onToggleFlag: (id: string) => void;
}) {
  const t = useT();
  const domId = slideId ?? section.id;
  const returnTo = `${lessonPath(section.id)}${layout === "full" ? "?view=source" : ""}#${domId}`;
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
        <div className="flex items-start gap-2 justify-between reader-section-title">
          <div className="min-w-0 grid gap-0.5">
            <h2 className="m-0">
              {partCount > 1 ? (
                <span className="sr-only">
                  {t("Section {number}", { number: section.order })}
                  {", "}
                  {t("Part {part} of {total}", { part: partIndex + 1, total: partCount })}
                  {": "}
                </span>
              ) : null}
              {section.title?.en ? (
                section.title.en
              ) : translatedTitle ? (
                <LearningTranslation lang="en">{translatedTitle}</LearningTranslation>
              ) : (
                sectionTypeLabel(section.type)
              )}
            </h2>
            {section.title?.zh ? (
              <p lang="zh-Hans" className="small muted m-0">
                {section.title.zh}
              </p>
            ) : null}
            {studied || flagged ? (
              <div className="flex items-center gap-x-4 gap-y-1 flex-wrap mt-1 text-(length:--type-label) text-muted-foreground">
                {studied ? <StatusMark state="done" className="study-state">{t("Studied")}</StatusMark> : null}
                {flagged ? <StatusMark state="flagged" className="study-flagged">{t("Flagged")}</StatusMark> : null}
              </div>
            ) : null}
          </div>
          <SectionVoiceButton section={section} sectionAudio={sectionAudio} />
        </div>
        <SectionRecordingNotice section={section} />
      </div>
      <SectionRenderer
        section={section}
        sectionAudio={sectionAudio}
        revision={revision}
        translations={translations}
        returnTo={returnTo}
        sectionHidden={hidden}
        practiceId={practiceId}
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
            {studied ? <CheckIcon aria-hidden="true" /> : null}
            {t("Mark studied")}
          </Button>
          <Button
            variant={flagged ? "secondary" : "ghost"}
            size="lg"
            className={`min-h-11${flagged ? " study-flagged" : ""}`}
            aria-pressed={flagged}
            disabled={marksLoading || marksError || pendingFlagId !== null}
            onClick={() => onToggleFlag(section.id)}
          >
            <BookmarkIcon aria-hidden="true" fill={flagged ? "currentColor" : "none"} />
            {t("Flag for later")}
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
