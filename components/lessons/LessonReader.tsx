"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";
import { readingClasses, savePreference, useReadingPreferences } from "@/lib/storage/preferences";
import { toggleStudyMark, useStudyMarks } from "@/lib/progress/study-marks";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { LessonMinimap } from "./LessonMinimap";
import {
  DevicePronunciationProvider,
  PronunciationNotice,
} from "@/components/pronunciation/Pronunciation";
import { useStudyDestination } from "@/lib/navigation/use-study-destination";

import { buildLearningPlan, type LearningSection } from "@/lib/lessons/curation";
import type { LearningTranslations } from "@/lib/learning/translations";
import { cn } from "cn";
import { useT, useStableT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { LessonSection } from "./LessonSection";
import { LessonReaderHeader } from "./LessonReaderHeader";
import { LessonBody } from "./LessonBody";
import { useLessonProgress } from "./use-lesson-progress";
import { useResumeProgress, useResumeScroll, useResumeStudyPlace } from "./use-lesson-resume";
import { useFragmentNavigation, useReaderSmoothScroll } from "./use-fragment-navigation";
import { useActiveSection } from "./use-active-section";
import { useStickyToolbarHeight } from "./use-sticky-toolbar";

const learningAvailabilityClass = "text-(length:--type-label) text-muted-foreground leading-[1.5]";

const readerLayoutClass =
  "min-w-0 min-[1100px]:grid min-[1100px]:[grid-template-columns:minmax(0,_1fr)_244px] min-[1100px]:gap-7 min-[1100px]:items-start";

function containsTranslation(value: unknown, translations: LearningTranslations): boolean {
  if (typeof value === "string") return Boolean(translations[value]);
  if (Array.isArray(value)) return value.some((item) => containsTranslation(item, translations));
  if (value !== null && typeof value === "object")
    return Object.values(value).some((item) => containsTranslation(item, translations));
  return false;
}
const PINYIN_FIELD = /"(?:pinyin|\w+_pinyin)":\s*"[^"\s]/u;
const MEANING_FIELD = /"(?:translation|definitions|english)":\s*(?:"[^"\s]|\{)/u;
function LessonReaderContent({
  lesson,
  revision,
  translations,
  initialMode = "learning",
}: {
  lesson: LessonCorpus;
  revision: string;
  translations: LearningTranslations;
  initialMode?: "learning" | "source";
}) {
  const t = useT();
  const tStable = useStableT();
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"learning" | "source">(initialMode);
  const [optionalOpen, setOptionalOpen] = useState(false);
  const optionalDetails = useRef<HTMLDetailsElement>(null);
  const routeQuery = useSearchParams().toString();
  const [pendingFlagId, setPendingFlagId] = useState<string | null>(null);
  const [resumeNotice, setResumeNotice] = useState("");
  const preferences = useReadingPreferences();
  const { progress, progressLoading: progressRecordLoading, writeProgress } = useLessonProgress(lesson);
  const plan = useMemo(() => buildLearningPlan(lesson), [lesson]);
  const sectionIds = useMemo(() => lesson.sections.map((section) => section.id), [lesson.sections]);
  const {
    marks,
    isLoading: marksLoading,
    error: marksError,
    retry: retryStudyMarks,
  } = useStudyMarks(sectionIds);
  const [active, setActive] = useState(plan.core[0]?.section.id ?? lesson.sections[0]?.id ?? "");
  const selectedSection = useRef<string | null>(null);
  const navigationReady = useResumeStudyPlace({
    lesson,
    plan,
    tStable,
    setActive,
    setOptionalOpen,
    setMessage,
  });
  const reader = useRef<HTMLElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  // Let the browser own disclosure attributes: fragment navigation can reveal
  // a closed details element before React hydrates it.
  useLayoutEffect(() => {
    const details = optionalDetails.current;
    if (!details) return;
    if (optionalOpen) details.open = true;
    else if (details.open) setOptionalOpen(true);
  }, [optionalOpen, mode]);
  useFragmentNavigation({ lessonId: lesson.id, mode, routeQuery, reader });
  useReaderSmoothScroll();
  const pinyin = preferences?.pinyin !== false;
  const meanings = preferences?.meanings !== false;
  const saveToggle = (id: "pinyin" | "meanings", value: boolean) =>
    void savePreference(id, value).catch(() => setMessage(t("Preference could not be saved.")));
  const visibleSections = useMemo(
    () =>
      mode === "source"
        ? lesson.sections
        : [
            ...plan.core.map((item) => item.section),
            ...(optionalOpen ? plan.optional.map((item) => item.section) : []),
          ],
    [lesson.sections, mode, optionalOpen, plan],
  );
  const learningSections = useMemo(() => [...plan.core, ...plan.optional], [plan]);
  const learningSectionById = useMemo(
    () => new Map(learningSections.map((item) => [item.section.id, item] as const)),
    [learningSections],
  );
  const learningJson = useMemo(
    () =>
      learningSections.map(({ section, optionalExercises }) =>
        JSON.stringify([section.content, optionalExercises ?? []]),
      ),
    [learningSections],
  );
  const hasPinyin = learningJson.some((json) => PINYIN_FIELD.test(json));
  const hasAddedTranslations = useMemo(
    () =>
      learningSections.some(
        ({ section, referenceEntries, optionalExercises }) =>
          containsTranslation(section.content, translations) ||
          Boolean(section.title?.zh && translations[section.title.zh]) ||
          containsTranslation(referenceEntries ?? [], translations) ||
          containsTranslation(optionalExercises ?? [], translations),
      ),
    [learningSections, translations],
  );
  const hasMeaning = hasAddedTranslations || learningJson.some((json) => MEANING_FIELD.test(json));
  const stickyTools = mode === "learning" && (hasPinyin || hasMeaning);
  useStickyToolbarHeight({ reader, tools, stickyTools });
  async function saveSection(id: string, complete = false) {
    setActive(id);
    try {
      await writeProgress(id, complete);
    } catch {
      setMessage(t("Progress could not be saved. Check browser storage and retry."));
    }
  }
  async function toggleFlag(id: string) {
    setPendingFlagId(id);
    try {
      await toggleStudyMark(id, "flagged");
    } catch {
      setMessage(t("Section flag could not be saved. Check browser storage and retry."));
    } finally {
      setPendingFlagId(null);
    }
  }
  const resumeTarget = useResumeProgress({
    lesson,
    plan,
    tStable,
    selectedSectionRef: selectedSection,
    setActive,
    setMode,
    setOptionalOpen,
    setResumeNotice,
    setMessage,
  });
  const selectedId = visibleSections.some((section) => section.id === active)
    ? active
    : (visibleSections[0]?.id ?? "");
  const destinationError = useStudyDestination(
    navigationReady
      ? {
          id: "lesson",
          href: `/lessons/${lesson.lesson_number}?view=${mode}`,
          label: `Lesson ${lesson.lesson_number}`,
          itemId: selectedId || undefined,
        }
      : null,
  );
  useActiveSection({
    visibleSections,
    writeProgress,
    tStable,
    selectedSectionRef: selectedSection,
    setActive,
    setMessage,
  });
  useResumeScroll({ resumeTarget, visibleSections });
  const completedIds = progress?.completedSectionIds ?? [];
  const absentProgress = completedIds.filter(
    (id) => !lesson.sections.some((section) => section.id === id),
  ).length;
  const sectionIsStudied = (id: string) => completedIds.includes(id);
  const completedCore = plan.core.filter((item) => sectionIsStudied(item.section.id)).length;
  const translatedTitle = (section: Section) =>
    mode === "learning" && meanings && !section.title?.en && section.title?.zh
      ? translations[section.title.zh]
      : undefined;
  const sectionTitle = (section: Section) => {
    const translated = translatedTitle(section);
    if (section.title?.en) return { text: section.title.en, lang: "en" };
    if (translated) return { text: translated, lang: "en" };
    if (section.title?.zh) {
      return { text: section.title.zh, lang: "zh-Hans" };
    }
    return { text: section.type.replaceAll("_", " "), lang: "en" };
  };
  const sectionIsFlagged = (id: string) => marks[id]?.flagged ?? false;
  const progressLoading = progressRecordLoading || marksLoading;
  const renderSection = (section: Section, learningEntry?: LearningSection, core = false) => (
    <LessonSection
      key={`${mode}:${section.id}`}
      section={section}
      lessonNumber={lesson.lesson_number}
      mode={mode}
      revision={revision}
      translations={translations}
      translatedTitle={translatedTitle(section)}
      learningEntry={learningEntry}
      core={core}
      studied={sectionIsStudied(section.id)}
      flagged={sectionIsFlagged(section.id)}
      marksLoading={marksLoading}
      marksError={Boolean(marksError)}
      pendingFlagId={pendingFlagId}
      onSaveSection={(id, complete) => void saveSection(id, complete)}
      onToggleFlag={(id) => void toggleFlag(id)}
    />
  );
  return (
    <DevicePronunciationProvider scope={`${lesson.id}:${mode}`}>
      <div className={cn(readerLayoutClass, "reader-layout")}>
        <article
          ref={reader}
          className={cn(
            "max-w-225 reader",
            // The original source is always shown in full; only text size applies there.
            readingClasses(mode === "learning" ? preferences : preferences && { ...preferences, pinyin: true, meanings: true }),
          )}
        >
          <LessonReaderHeader
            lesson={lesson}
            toolsRef={tools}
            stickyTools={stickyTools}
            mode={mode}
            onModeChange={(view) => {
              setMode(view);
              setResumeNotice("");
            }}
            hasPinyin={hasPinyin}
            hasMeaning={hasMeaning}
            pinyin={pinyin}
            meanings={meanings}
            onTogglePreference={saveToggle}
          />
          <PronunciationNotice />
          {mode === "learning" && plan.core.length ? (
            <p className="small muted" aria-live="polite">
              <T params={{ done: completedCore, total: plan.core.length }}>{"{done} of {total} core sections studied"}</T>
            </p>
          ) : null}
          {message ? <Alert variant="error">{message}</Alert> : null}
          {destinationError ? <Alert variant="error">{t(destinationError)}</Alert> : null}
          {marksError ? (
            <Alert variant="error">
              {t(marksError)}{" "}
              <Button type="button" size="sm" variant="secondary" onClick={retryStudyMarks}>
                <T>Retry saved marks</T>
              </Button>
            </Alert>
          ) : null}
          {resumeNotice ? (
            <Alert variant="info" className={learningAvailabilityClass}>
              {t(resumeNotice)}
            </Alert>
          ) : null}
          {absentProgress ? (
            <Alert variant="warning" role="status">
              <T params={{ count: absentProgress }}>{"Saved progress refers to {count} sections absent from this source revision. Those records are retained."}</T>
            </Alert>
          ) : null}
          <LessonBody
            lesson={lesson}
            plan={plan}
            mode={mode}
            learningSectionById={learningSectionById}
            availabilityClass={learningAvailabilityClass}
            optionalDetails={optionalDetails}
            onOptionalToggle={setOptionalOpen}
            onOpenSource={() => setMode("source")}
            renderSection={renderSection}
          />
        </article>
        <LessonMinimap
          sections={visibleSections.map((section) => {
            const title = sectionTitle(section);
            return {
              id: section.id,
              order: section.order,
              title: title.text,
              lang: title.lang,
              studied: Boolean(sectionIsStudied(section.id)),
              flagged: sectionIsFlagged(section.id),
            };
          })}
          selectedId={selectedId}
          loading={progressLoading}
          flagsUnavailable={Boolean(marksError)}
          onNavigate={(id) => {
            selectedSection.current = id;
            document.getElementById(id)?.focus({ preventScroll: true });
            void saveSection(id);
          }}
        />
      </div>
    </DevicePronunciationProvider>
  );
}

export function LessonReader(props: {
  lesson: LessonCorpus;
  revision: string;
  translations: LearningTranslations;
  initialMode?: "learning" | "source";
}) {
  return <LessonReaderContent key={`${props.lesson.id}:${props.initialMode ?? "learning"}`} {...props} />;
}
