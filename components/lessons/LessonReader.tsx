"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";
import { isHiddenSectionId, sectionTypeLabel } from "@/lib/lessons/hidden-sections";
import {
  readingClasses,
  savePreference,
  useReadingPreferences,
  type ReaderLayout,
} from "@/lib/storage/preferences";
import { toggleStudyMark, useStudyMarks } from "@/lib/progress/study-marks";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { LessonMinimap } from "./LessonMinimap";
import { Icon } from "@/components/layout/Icon";
import { Progress } from "@/components/ui/progress";
import {
  DevicePronunciationProvider,
} from "@/components/pronunciation/Pronunciation";
import { prefetchPage, savesData } from "@/lib/navigation/prefetch-page";
import { useStudyDestination } from "@/lib/navigation/use-study-destination";
import type { LearningTranslations } from "@/lib/learning/translations";
import { cn } from "cn";
import { useT, useStableT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { LessonSection } from "./LessonSection";
import { LessonReaderHeader } from "./LessonReaderHeader";
import { LessonBody } from "./LessonBody";
import { LessonInkProvider } from "./InkText";
import { lessonWords } from "@/lib/corpus/copybook";
import {
  buildLessonSlides,
  findSlideForSection,
  type LessonSlide,
} from "./lesson-slides";
import { useLessonProgress } from "./use-lesson-progress";
import {
  useResumeProgress,
  useResumeScroll,
  useResumeStudyPlace,
} from "./use-lesson-resume";
import {
  useFragmentNavigation,
  useReaderSmoothScroll,
} from "./use-fragment-navigation";
import { useActiveSection } from "./use-active-section";
import { lessonIdFor, lessonPath } from "@/lib/corpus/ids";

const readerLayoutClass =
  "min-w-0 min-[1100px]:grid min-[1100px]:[grid-template-columns:minmax(0,_1fr)_248px] min-[1100px]:gap-7 min-[1100px]:items-start";

/** Its container is measured in rem, so at a large text size the count takes its own line
 * above the buttons and is never squeezed into a column of letters. */
const readerPagerRowClass =
  "flex max-w-225 items-center @max-[20rem]:flex-wrap justify-between gap-x-3 gap-y-2 max-[1099px]:pr-[72px]";

/** The last slide's longer label takes two lines on a phone rather than a taller dock. */
const readerPagerEndClass =
  "flex-none max-md:max-w-28 max-md:whitespace-normal max-md:text-center max-md:text-(length:--type-label) max-md:leading-tight";

/** Publishes the fixed pager's height as --reader-dock, so the page's end, keyboard
 * focus and the checked-answer band stay clear of it at any text size. */
function useDockHeight(shown: boolean) {
  const pager = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = pager.current;
    if (!shown || !node) return;
    const root = document.documentElement;
    const measure = () => root.style.setProperty("--reader-dock", `${node.offsetHeight}px`);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(node);
    return () => {
      observer?.disconnect();
      root.style.removeProperty("--reader-dock");
    };
  }, [shown]);
  return pager;
}

function containsTranslation(
  value: unknown,
  translations: LearningTranslations,
): boolean {
  if (typeof value === "string") return Boolean(translations[value]);
  if (Array.isArray(value))
    return value.some((item) => containsTranslation(item, translations));
  if (value !== null && typeof value === "object")
    return Object.values(value).some((item) =>
      containsTranslation(item, translations),
    );
  return false;
}

/** The lesson on screen settles first; then the next one loads behind it. */
const NEXT_LESSON_DELAY = 3000;

const PINYIN_FIELD = /"(?:pinyin|\w+_pinyin)":\s*"[^"\s]/u;
const MEANING_FIELD = /"(?:translation|definitions|english)":\s*(?:"[^"\s]|\{)/u;

function LessonReaderContent({
  lesson,
  revision,
  translations,
  hasNextLesson = false,
}: {
  lesson: LessonCorpus;
  revision: string;
  translations: LearningTranslations;
  hasNextLesson?: boolean;
}) {
  const t = useT();
  const tStable = useStableT();
  const [message, setMessage] = useState("");
  const [layoutOverride, setLayoutOverride] = useState<ReaderLayout | null>(null);
  const searchParams = useSearchParams();
  const routeQuery = searchParams.toString();
  const practiceId = searchParams.get("practice");
  const [pendingFlagId, setPendingFlagId] = useState<string | null>(null);
  const preferences = useReadingPreferences();
  const layout: ReaderLayout = layoutOverride ?? preferences?.readerLayout ?? "paged";

  const {
    progress,
    progressLoading: progressRecordLoading,
    writeProgress,
  } = useLessonProgress(lesson);

  const slides = useMemo(() => buildLessonSlides(lesson.sections), [lesson.sections]);
  const sectionIds = useMemo(
    () => lesson.sections.map((section) => section.id),
    [lesson.sections],
  );
  const {
    marks,
    isLoading: marksLoading,
    error: marksError,
    retry: retryStudyMarks,
  } = useStudyMarks(sectionIds);

  const [activeSlideId, setActiveSlideId] = useState(slides[0]?.id ?? "");
  const [activeSectionId, setActiveSectionId] = useState(lesson.sections[0]?.id ?? "");
  const selectedSection = useRef<string | null>(null);

  const selectSlide = useCallback((slideId: string, sectionId: string) => {
    setActiveSlideId(slideId);
    setActiveSectionId(sectionId);
  }, []);

  const selectSection = useCallback(
    (sectionId: string) => {
      setActiveSectionId(sectionId);
      const firstSlide = findSlideForSection(slides, sectionId);
      if (firstSlide) setActiveSlideId(firstSlide.id);
    },
    [slides],
  );

  const navigationReady = useResumeStudyPlace({
    lesson,
    tStable,
    onSelectSection: selectSection,
    setMessage,
  });

  const reader = useRef<HTMLElement>(null);
  const pager = useDockHeight(layout === "paged" && slides.length > 0);

  useFragmentNavigation({
    lessonId: lesson.id,
    layout,
    slides,
    activeSlideId,
    onSelectSlide: selectSlide,
    routeQuery,
    practiceId,
    reader,
  });
  useReaderSmoothScroll();

  const pinyin = preferences?.pinyin !== false;
  const meanings = preferences?.meanings !== false;
  const saveToggle = (id: "pinyin" | "meanings", value: boolean) =>
    void savePreference(id, value).catch(() =>
      setMessage(t("Preference could not be saved.")),
    );

  const handleLayoutChange = (nextLayout: ReaderLayout) => {
    // Full page tracks the section being read without moving the slide; back
    // in Paged, open the slide of that section rather than a stale one.
    if (nextLayout === "paged" && slides.find((slide) => slide.id === activeSlideId)?.sectionId !== activeSectionId) {
      const slide = findSlideForSection(slides, activeSectionId);
      if (slide) setActiveSlideId(slide.id);
    }
    setLayoutOverride(nextLayout);
    void savePreference("readerLayout", nextLayout).catch(() =>
      setMessage(t("Preference could not be saved.")),
    );
  };

  const sectionJson = useMemo(
    () => lesson.sections.map((section) => JSON.stringify(section.content)),
    [lesson.sections],
  );
  const hasPinyin = sectionJson.some((json) => PINYIN_FIELD.test(json));
  const hasAddedTranslations = useMemo(
    () =>
      lesson.sections.some(
        (section) =>
          containsTranslation(section.content, translations) ||
          Boolean(section.title?.zh && translations[section.title.zh]),
      ),
    [lesson.sections, translations],
  );
  const hasMeaning =
    hasAddedTranslations || sectionJson.some((json) => MEANING_FIELD.test(json));

  const currentSlideIndex = Math.max(
    0,
    slides.findIndex((slide) => slide.id === activeSlideId),
  );
  const currentSlide = slides[currentSlideIndex];
  const lastSlide = currentSlideIndex >= slides.length - 1;
  const nextLessonHref = lessonPath(lessonIdFor(lesson.lesson_number + 1, lesson.book_id));
  const router = useRouter();
  useEffect(() => {
    if (!hasNextLesson || savesData()) return;
    const timer = setTimeout(() => prefetchPage(router, nextLessonHref), NEXT_LESSON_DELAY);
    return () => clearTimeout(timer);
  }, [router, hasNextLesson, nextLessonHref]);

  async function saveSection(id: string, complete = false) {
    setActiveSectionId(id);
    try {
      await writeProgress(id, complete);
    } catch {
      setMessage(t("Progress could not be saved. Check that this browser can save site data, then retry."));
    }
  }

  function focusTarget(domId: string) {
    requestAnimationFrame(() => {
      const target = document.getElementById(domId);
      target?.scrollIntoView({ block: "start" });
      target?.focus({ preventScroll: true });
    });
  }

  function turnToSlide(slide: LessonSlide | undefined) {
    if (!slide) return;
    selectedSection.current = slide.sectionId;
    selectSlide(slide.id, slide.sectionId);
    void saveSection(slide.sectionId);
    if (typeof window !== "undefined" && window.location.hash) {
      const targetHash = `#${slide.sectionId}`;
      if (window.location.hash !== targetHash) {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}${targetHash}`,
        );
      }
    }
    focusTarget(slide.id);
  }

  function turnToSection(sectionId: string) {
    selectedSection.current = sectionId;
    selectSection(sectionId);
    void saveSection(sectionId);
    if (typeof window !== "undefined") {
      const targetHash = `#${sectionId}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(
          null,
          "",
          `${window.location.pathname}${window.location.search}${targetHash}`,
        );
      }
    }
    focusTarget(sectionId);
  }

  async function toggleFlag(id: string) {
    setPendingFlagId(id);
    try {
      await toggleStudyMark(id, "flagged");
    } catch {
      setMessage(t("Section flag could not be saved. Check that this browser can save site data, then retry."));
    } finally {
      setPendingFlagId(null);
    }
  }

  const resumeTarget = useResumeProgress({
    lesson,
    tStable,
    selectedSectionRef: selectedSection,
    onSelectSection: selectSection,
    setMessage,
  });

  const selectedSectionId =
    layout === "paged"
      ? (currentSlide?.sectionId ?? lesson.sections[0]?.id ?? "")
      : lesson.sections.some((section) => section.id === activeSectionId)
        ? activeSectionId
        : (lesson.sections[0]?.id ?? "");

  const destinationError = useStudyDestination(
    navigationReady
      ? {
          id: "lesson",
          href: `${lessonPath(lesson.id)}${layout === "full" ? "?view=source" : ""}`,
          label: lesson.title.zh ? `Lesson ${lesson.lesson_number} · ${lesson.title.zh}` : `Lesson ${lesson.lesson_number}`,
          itemId: selectedSectionId || undefined,
        }
      : null,
  );

  useActiveSection({
    layout,
    sections: lesson.sections,
    writeProgress,
    tStable,
    selectedSectionRef: selectedSection,
    setActiveSectionId,
    setMessage,
  });

  useResumeScroll({
    resumeTarget,
    sections: lesson.sections,
    activeSlideId,
    ready: preferences !== undefined,
  });

  const completedIds = progress?.completedSectionIds ?? [];
  const absentProgress = completedIds.filter(
    (id) => !isHiddenSectionId(id) && !lesson.sections.some((section) => section.id === id),
  ).length;
  const sectionIsStudied = (id: string) => completedIds.includes(id);
  const studiedCount = lesson.sections.filter((section) =>
    sectionIsStudied(section.id),
  ).length;

  const translatedTitle = (section: Section) =>
    meanings && !section.title?.en && section.title?.zh
      ? translations[section.title.zh]
      : undefined;

  const sectionTitle = (section: Section) => {
    const translated = translatedTitle(section);
    if (section.title?.en) return { text: section.title.en, lang: "en" };
    if (translated) return { text: translated, lang: "en" };
    if (section.title?.zh) return { text: section.title.zh, lang: "zh-Hans" };
    return { text: sectionTypeLabel(section.type), lang: "en" };
  };

  const sectionIsFlagged = (id: string) => marks[id]?.flagged ?? false;
  const progressLoading = progressRecordLoading || marksLoading;

  const words = useMemo(() => lessonWords(lesson), [lesson]);

  const renderSlide = (slide: LessonSlide, hidden: boolean) => (
    <LessonSection
      key={`paged:${slide.id}`}
      slideId={slide.id}
      partIndex={slide.partIndex}
      partCount={slide.partCount}
      sectionAudio={slide.sectionAudio}
      section={slide.section}
      layout="paged"
      revision={revision}
      translations={meanings ? translations : undefined}
      translatedTitle={translatedTitle(slide.section)}
      hidden={hidden}
      studied={sectionIsStudied(slide.sectionId)}
      flagged={sectionIsFlagged(slide.sectionId)}
      marksLoading={marksLoading}
      marksError={Boolean(marksError)}
      pendingFlagId={pendingFlagId}
      practiceId={practiceId}
      onSaveSection={(id, complete) => void saveSection(id, complete)}
      onToggleFlag={(id) => void toggleFlag(id)}
    />
  );

  const renderFullSection = (section: Section) => (
    <LessonSection
      key={`full:${section.id}`}
      section={section}
      layout="full"
      revision={revision}
      translations={meanings ? translations : undefined}
      translatedTitle={translatedTitle(section)}
      studied={sectionIsStudied(section.id)}
      flagged={sectionIsFlagged(section.id)}
      marksLoading={marksLoading}
      marksError={Boolean(marksError)}
      pendingFlagId={pendingFlagId}
      practiceId={practiceId}
      onSaveSection={(id, complete) => void saveSection(id, complete)}
      onToggleFlag={(id) => void toggleFlag(id)}
    />
  );

  return (
    <DevicePronunciationProvider scope={`${lesson.id}:${layout}`}>
      <div className={cn(readerLayoutClass, "reader-layout")}>
        <article
          ref={reader}
          className={cn("max-w-225 reader", readingClasses(preferences))}
        >
          <LessonReaderHeader
            lesson={lesson}
            layout={layout}
            onLayoutChange={handleLayoutChange}
            hasPinyin={hasPinyin}
            hasMeaning={hasMeaning}
            pinyin={pinyin}
            meanings={meanings}
            onTogglePreference={saveToggle}
            pastStart={layout === "paged" && currentSlideIndex > 0}
          />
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
          {absentProgress ? (
            <Alert variant="warning" role="status">
              <T params={{ count: absentProgress }}>
                {absentProgress === 1
                  ? "{count} section you studied is no longer in this lesson. Your progress on it is kept."
                  : "{count} sections you studied are no longer in this lesson. Your progress on them is kept."}
              </T>
            </Alert>
          ) : null}
          <LessonInkProvider words={words}>
          <LessonBody
            lesson={lesson}
            layout={layout}
            slides={slides}
            activeSlideId={currentSlide?.id ?? ""}
            renderSlide={renderSlide}
            renderFullSection={renderFullSection}
          />
          </LessonInkProvider>
          {layout === "paged" && slides.length > 0 ? (
            <nav ref={pager} className="reader-pager" aria-label={t("Slide navigation")}>
              <Progress
                aria-label={t("Position in this lesson")}
                value={currentSlideIndex + 1}
                max={slides.length}
              />
              <div className="@container"><div className={readerPagerRowClass}>
                <Button
                  type="button"
                  variant="secondary"
                  className="max-md:w-[44px] max-md:px-0"
                  disabled={currentSlideIndex <= 0}
                  onClick={() => turnToSlide(slides[currentSlideIndex - 1])}
                >
                  <Icon name="previous" />
                  <span className="max-md:sr-only"><T>Previous</T></span>
                </Button>
                <p className="m-0 text-(length:--type-label) text-muted-foreground tabular-nums @max-[20rem]:order-first @max-[20rem]:basis-full min-w-0 flex-1 max-md:text-(length:--type-micro) md:min-w-0 md:flex-1 md:basis-0 md:text-center" aria-live="polite">
                  <T params={{ current: currentSlideIndex + 1, total: slides.length }}>
                    {"Slide {current} of {total}"}
                  </T>
                  {/* The minimap states progress on wide screens; phones read it here. */}
                  <span className="min-[1100px]:hidden block">
                    <span className="md:hidden sr-only">{" · "}</span>
                    <T params={{ done: studiedCount, total: lesson.sections.length }}>{"{done}/{total} studied"}</T>
                  </span>
                </p>
                {lastSlide && hasNextLesson ? (
                  <Button asChild className={readerPagerEndClass}>
                    <Link href={nextLessonHref}>
                      <T>Next lesson</T>
                      <span className="max-md:hidden"><Icon name="next" /></span>
                    </Link>
                  </Button>
                ) : lastSlide ? (
                  <Button asChild variant="secondary" className={readerPagerEndClass}>
                    <Link href="/lessons">
                      <T>Back to lessons</T>
                    </Link>
                  </Button>
                ) : (
                  <Button type="button" className="flex-none" onClick={() => turnToSlide(slides[currentSlideIndex + 1])}>
                    <T>Next</T>
                    <Icon name="next" />
                  </Button>
                )}
              </div></div>
            </nav>
          ) : null}
        </article>
        <LessonMinimap
          sections={lesson.sections.map((section) => {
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
          selectedId={selectedSectionId}
          partInfo={
            layout === "paged" && currentSlide && currentSlide.partCount > 1
              ? { part: currentSlide.partIndex + 1, total: currentSlide.partCount }
              : null
          }
          loading={progressLoading}
          flagsUnavailable={Boolean(marksError)}
          onNavigate={turnToSection}
        />
      </div>
    </DevicePronunciationProvider>
  );
}

export function LessonReader(props: {
  lesson: LessonCorpus;
  revision: string;
  translations: LearningTranslations;
  hasNextLesson?: boolean;
}) {
  return <LessonReaderContent key={props.lesson.id} {...props} />;
}
