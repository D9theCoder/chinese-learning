"use client";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Bookmark } from "lucide-react";
import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";
import { db } from "@/lib/storage/db.client";
import { toggleStudyMark, useStudyMarks } from "@/lib/progress/study-marks";
import { SectionRenderer } from "./SectionRenderer";
import { SourceDetails } from "./SourceDetails";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/layout/Icon";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Badge } from "@/components/ui/badge";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { LessonMinimap } from "./LessonMinimap";
import { PinyinText } from "@/components/ui/pinyin-text";
import {
  DevicePronunciationProvider,
  PronunciationNotice,
  SoundButton,
} from "@/components/express/Pronunciation";
import { useStudyDestination } from "@/lib/navigation/use-study-destination";

import { buildLearningPlan, type LearningSection } from "@/lib/learning/curation";
import type { LearningTranslations } from "@/lib/learning/translations";
import { cn } from "@/lib/utils";
import { studyState } from "@/components/ui/study-state";
import { LessonSectionShell } from "@/components/lessons/LessonSectionShell";
import { LearningTranslation } from "@/components/lessons/LearningTranslation";
import { useT, useStableT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

const learningAvailabilityClass = "text-(length:--type-label) text-muted-foreground leading-[1.5]";

const readerHeaderClass =
  "max-md:gap-y-0.5 max-md:gap-x-3 lg:grid lg:[grid-template-columns:minmax(0,_1fr)_minmax(160px,_240px)] lg:gap-y-2 lg:gap-x-6 lg:items-start";

const readerLayoutClass =
  "min-w-0 min-[1100px]:grid min-[1100px]:[grid-template-columns:minmax(0,_1fr)_244px] min-[1100px]:gap-7 min-[1100px]:items-start";

const readerSectionHeadingClass = "mt-0 mb-5.5 mx-0 py-3.5 px-4.5 rounded-[8px] bg-night text-on-night";

const readerToolsToolbarClass =
  "flex items-center gap-y-2 gap-x-4.5 flex-wrap my-2 mx-0 sticky top-0 bg-background py-2 px-0 border-b border-b-border z-[10] max-[420px]:gap-[7px]";

const sectionActionsClass =
  "flex justify-between gap-3 flex-wrap mt-6 pt-4 border-t border-t-border border-t-vocabulary-border";

const statusStatusWarningClass =
  "inline-flex bg-warning text-warning-text rounded-[5px] py-0.5 px-2 text-(length:--type-micro) font-[550]";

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
  const [resumeTarget, setResumeTarget] = useState<string | null>(null);
  const [navigationReady, setNavigationReady] = useState(false);
  const preferences = useLiveQuery(() => db.preferences.toArray());
  const progressRecords = useLiveQuery(() => db.lessonProgress.toArray());
  const progress = progressRecords?.find((record) => record.lessonId === lesson.id);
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
  const scrolledResumeTarget = useRef<string | null>(null);
  /** Records the last visited section, optionally toggling it as studied. */
  const writeProgress = useCallback(
    (id: string, toggleStudied = false) =>
      db.transaction("rw", db.lessonProgress, async () => {
        const existing = await db.lessonProgress.get(lesson.id);
        const studied = new Set(existing?.completedSectionIds ?? []);
        if (toggleStudied) {
          if (studied.has(id)) studied.delete(id);
          else studied.add(id);
        }
        await db.lessonProgress.put({
          lessonId: lesson.id,
          lessonNumber: lesson.lesson_number,
          lastSectionId: id,
          completedSectionIds: [...studied],
          updatedAt: new Date().toISOString(),
        });
      }),
    [lesson.id, lesson.lesson_number],
  );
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
  }, [lesson.id, lesson.sections, plan, tStable]);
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
  useEffect(() => {
    let frame = 0;
    let highlighted: HTMLElement | null = null;
    function resolveFragment(behavior: ScrollBehavior) {
      cancelAnimationFrame(frame);
      highlighted?.removeAttribute("data-source-target");
      highlighted = null;
      let id: string;
      try {
        id = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return;
      }
      const target = document.getElementById(id);
      if (!target || !reader.current?.contains(target)) return;
      // Includes optional exercises and source-reference disclosures.
      for (let parent = target.parentElement; parent; parent = parent.parentElement) {
        if (parent instanceof HTMLDetailsElement) parent.open = true;
        if (parent === reader.current) break;
      }
      if (id.startsWith("source-")) {
        highlighted = target;
        target.setAttribute("data-source-target", "");
      }
      frame = requestAnimationFrame(() => target.scrollIntoView({ block: "start", behavior }));
    }
    // A direct load lands on its section instantly; later fragment changes use
    // the reader's smooth scroll behavior so map jumps read as movement.
    resolveFragment("instant");
    const fragmentChanged = () => resolveFragment("auto");
    window.addEventListener("hashchange", fragmentChanged);
    window.addEventListener("popstate", fragmentChanged);
    return () => {
      cancelAnimationFrame(frame);
      highlighted?.removeAttribute("data-source-target");
      window.removeEventListener("hashchange", fragmentChanged);
      window.removeEventListener("popstate", fragmentChanged);
    };
  }, [lesson.id, mode, routeQuery]);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("reader-smooth-scroll");
    return () => root.classList.remove("reader-smooth-scroll");
  }, []);
  const preference = (id: string) => preferences?.find((entry) => entry.id === id)?.value;
  const pinyin = preference("pinyin") !== false;
  const meanings = preference("meanings") !== false;
  const savePreference = (id: string, value: boolean) =>
    void db.preferences.put({ id, value }).catch(() => setMessage(t("Preference could not be saved.")));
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
  useLayoutEffect(() => {
    const article = reader.current;
    const toolbar = tools.current;
    if (!article || !toolbar) return;
    const measure = () => {
      article.style.setProperty(
        "--reader-toolbar-height",
        `${stickyTools ? toolbar.getBoundingClientRect().height : 0}px`,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, [stickyTools]);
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
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("resume")) return;
    let cancelled = false;
    void db.lessonProgress
      .get(lesson.id)
      .then((saved) => {
        if (cancelled || !saved || !lesson.sections.some((section) => section.id === saved.lastSectionId))
          return;
        const id = saved.lastSectionId;
        selectedSection.current = id;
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
  }, [lesson.id, lesson.sections, plan, tStable]);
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
  useEffect(() => {
    if (selectedSection.current && !visibleSections.some((section) => section.id === selectedSection.current))
      selectedSection.current = null;
  }, [visibleSections]);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (selectedSection.current) {
          const selected = entries.find((entry) => entry.target.id === selectedSection.current);
          if (!selected || selected.isIntersecting) return;
          selectedSection.current = null;
        }
        const entry = entries.find((item) => item.isIntersecting);
        if (!entry) return;
        clearTimeout(timer!);
        timer = setTimeout(() => {
          if (selectedSection.current) return;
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
  }, [visibleSections, writeProgress, tStable]);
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
  const progressLoading = progressRecords === undefined || marksLoading;
  const renderSection = (section: Section, learningEntry?: LearningSection, core = false) => {
    const returnTo = `/lessons/${lesson.lesson_number}${mode === "source" ? "?view=source" : ""}#${section.id}`;
    const translated = translatedTitle(section);
    const studied = sectionIsStudied(section.id);
    const flagged = sectionIsFlagged(section.id);
    return (
      <LessonSectionShell
        key={`${mode}:${section.id}`}
        id={section.id}
        tabIndex={-1}
        data-section-type={section.type}
      >
        <div className={cn(readerSectionHeadingClass, "reader-section-heading")}>
          <div className="flex items-start flex-wrap gap-2 justify-between reader-section-title">
            <h2>
              {section.title?.en ? (
                section.title.en
              ) : translated ? (
                <LearningTranslation
                  lang="en"
                >
                  {translated}
                </LearningTranslation>
              ) : (
                section.type.replaceAll("_", " ")
              )}
            </h2>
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
                onClick={() => void saveSection(section.id, true)}
              >
                {studied ? t("Studied · undo") : t("Mark studied")}
              </Button>
            ) : null}
            <Button
              variant={flagged ? "secondary" : "ghost"}
              size="lg"
              className={`min-h-11${flagged ? " study-flagged" : ""}`}
              aria-pressed={flagged}
              disabled={marksLoading || Boolean(marksError) || pendingFlagId !== null}
              onClick={() => void toggleFlag(section.id)}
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
  };
  const viewControls = (
    <SlidingGroup
      segmented
      className="max-md:mt-2 max-md:mb-1.5 max-md:mx-0 mt-4 mb-2 mx-0 reader-view-controls"
      role="group"
      aria-label={t("Lesson view")}
    >
      {(
        [
          ["learning", "Learning"],
          ["source", "Original source"],
        ] as const
      ).map(([view, label]) => (
        <Button
          key={view}
          size="lg"
          variant="secondary"
          aria-pressed={mode === view}
          onClick={() => {
            setMode(view);
            setResumeNotice("");
          }}
        >
          {label}
        </Button>
      ))}
    </SlidingGroup>
  );
  return (
    <DevicePronunciationProvider scope={`${lesson.id}:${mode}`}>
      <div className={cn(readerLayoutClass, "reader-layout")}>
        <article
          ref={reader}
          className={[
            "max-w-225 reader",
            mode === "learning" && !pinyin ? "hide-pinyin" : "",
            mode === "learning" && !meanings ? "hide-meanings" : "",
            preference("fontSize") === "large" ? "font-large" : "",
          ]
            .filter(Boolean)
            .join("  ")}
        >
          <header className={cn(readerHeaderClass, "reader-header")}>
            <Button asChild variant="link">
              <Link href="/lessons">
                <Icon name="back" />
                <T>Back to lessons</T>
              </Link>
            </Button>
            <div className="lg:grid lg:gap-1 lg:min-w-0 reader-title-group">
              <div className="flex items-center gap-2 min-w-0 pronunciation-heading">
                <h1 className="text-(length:--type-lesson-title) leading-[1.5] font-[450]" lang="zh-Hans">
                  {lesson.title.zh}
                </h1>
                {lesson.title.zh && <SoundButton id={`lesson-title:${lesson.id}`} hanzi={lesson.title.zh} />}
              </div>
              {lesson.title.pinyin ? (
                <p className="pinyin">
                  <PinyinText>{lesson.title.pinyin}</PinyinText>
                </p>
              ) : null}
              <p>{lesson.title.en}</p>
            </div>
            <div className="lg:grid lg:gap-1 lg:pt-1 lg:min-w-0 reader-meta">
              <p className="small muted">
                <T>Lesson</T> {lesson.lesson_number}{" "}
                {lesson.extraction.status !== "completed" ? (
                  <Badge variant="secondary" className={cn(statusStatusWarningClass, "status")}>
                    <T>Extraction</T> {lesson.extraction.status.replaceAll("_", " ")}
                  </Badge>
                ) : null}
              </p>
              <SourceDetails source={lesson.source} extraction={lesson.extraction.status} id={lesson.id} />
            </div>
          </header>
          <div
            ref={tools}
            className={stickyTools ? cn(readerToolsToolbarClass, "reader-tools toolbar") : undefined}
          >
            {viewControls}
            {mode === "learning" && hasPinyin ? (
              <CheckboxField
                checked={pinyin}
                onCheckedChange={(checked) => savePreference("pinyin", checked === true)}
              >
                <T>Pinyin</T>
              </CheckboxField>
            ) : null}
            {mode === "learning" && hasMeaning ? (
              <CheckboxField
                checked={meanings}
                onCheckedChange={(checked) => savePreference("meanings", checked === true)}
              >
                <T>Meanings</T>
              </CheckboxField>
            ) : null}
          </div>
          <PronunciationNotice />
          {mode === "learning" && plan.core.length ? (
            <p className="small muted" aria-live="polite">
              <T params={{ done: completedCore, total: plan.core.length }}>{"{done} of {total} core sections studied"}</T>
            </p>
          ) : null}
          {message ? <Alert variant="error">{message}</Alert> : null}
          {destinationError ? <Alert variant="error">{destinationError}</Alert> : null}
          {marksError ? (
            <Alert variant="error">
              {marksError}{" "}
              <Button type="button" size="sm" variant="secondary" onClick={retryStudyMarks}>
                <T>Retry saved marks</T>
              </Button>
            </Alert>
          ) : null}
          {resumeNotice ? (
            <Alert variant="info" className={learningAvailabilityClass}>
              {resumeNotice}
            </Alert>
          ) : null}
          {absentProgress ? (
            <Alert variant="warning" role="status">
              <T params={{ count: absentProgress }}>{"Saved progress refers to {count} sections absent from this source revision. Those records are retained."}</T>
            </Alert>
          ) : null}
          {mode === "source" ? (
            lesson.sections.length ? (
              lesson.sections.map((section) => renderSection(section))
            ) : (
              <Alert variant="warning" role="status">
                <T>No sections are supplied in this source record.</T>
              </Alert>
            )
          ) : (
            <>
              {plan.core.map((item) =>
                renderSection(item.section, learningSectionById.get(item.section.id), true),
              )}
              {plan.unavailable.length > 0 || plan.excludedItems > 0 ? (
                <details className={cn(learningAvailabilityClass, "learning-availability")}>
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
                  <Button variant="secondary" onClick={() => setMode("source")}>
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
              {plan.optional.length ? (
                <details
                  className="my-6 mx-0 optional-practice"
                  ref={optionalDetails}
                  onToggle={(event) => {
                    setOptionalOpen(event.currentTarget.open);
                  }}
                >
                  <summary><T params={{ count: plan.optional.length }}>{"Optional practice and reference ({count})"}</T></summary>
                  {plan.optional.map((item) =>
                    renderSection(item.section, learningSectionById.get(item.section.id)),
                  )}
                </details>
              ) : null}
            </>
          )}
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
