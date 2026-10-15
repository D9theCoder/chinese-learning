"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Bookmark } from "lucide-react";
import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";
import { db } from "@/lib/storage/db.client";
import { toggleStudyMark, useStudyMarks } from "@/lib/progress/study-marks";
import { SectionRenderer } from "./SectionRenderer";
import { SourceDetails } from "./SourceDetails";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { buildLearningPlan, type LearningSection } from "@/lib/learning/curation";
import type { LearningTranslations } from "@/lib/learning/translations";

function containsTranslation(value: unknown, translations: LearningTranslations): boolean {
  if (typeof value === "string") return Boolean(translations[value]);
  if (Array.isArray(value))
    return value.some((item) => containsTranslation(item, translations));
  if (value !== null && typeof value === "object")
    return Object.values(value).some((item) =>
      containsTranslation(item, translations),
    );
  return false;
}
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
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"learning" | "source">(initialMode);
  const [optionalOpen, setOptionalOpen] = useState(false);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [pendingFlagId, setPendingFlagId] = useState<string | null>(null);
  const [resumeNotice, setResumeNotice] = useState("");
  const [resumeTarget, setResumeTarget] = useState<string | null>(null);
  const preferences = useLiveQuery(() => db.preferences.toArray());
  const progressRecords = useLiveQuery(() => db.lessonProgress.toArray());
  const progress = progressRecords?.find((record) => record.lessonId === lesson.id);
  const plan = useMemo(() => buildLearningPlan(lesson), [lesson]);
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
  const [active, setActive] = useState(
    plan.core[0]?.section.id ?? lesson.sections[0]?.id ?? "",
  );
  const selectedSection = useRef<string | null>(null);
  const scrolledResumeTarget = useRef<string | null>(null);
  const pinyin =
    preferences?.find((preference) => preference.id === "pinyin")?.value !==
    false;
  const meanings =
    preferences?.find((preference) => preference.id === "meanings")?.value !==
    false;
  const visibleSections = useMemo(
    () =>
      mode === "source"
        ? lesson.sections
        : [
            ...plan.core.map((item) => item.section),
            ...(optionalOpen
              ? plan.optional.map((item) => item.section)
              : []),
          ],
    [lesson.sections, mode, optionalOpen, plan],
  );
  const learningSections = useMemo(
    () => [...plan.core, ...plan.optional],
    [plan],
  );
  const learningSectionById = useMemo(
    () =>
      new Map(
        learningSections.map((item) => [item.section.id, item] as const),
      ),
    [learningSections],
  );
  const hasPinyin = useMemo(
    () =>
      learningSections.some(
        ({ section, optionalExercises }) =>
          /"(?:pinyin|\w+_pinyin)":\s*"[^"\s]/u.test(
            JSON.stringify(section.content),
          ) ||
          /"(?:pinyin|\w+_pinyin)":\s*"[^"\s]/u.test(
            JSON.stringify(optionalExercises ?? []),
          ),
      ),
    [learningSections],
  );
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
  const hasMeaning = useMemo(
    () =>
      hasAddedTranslations ||
      learningSections.some(
        ({ section, optionalExercises }) =>
          /"(?:translation|definitions|english)":\s*(?:"[^"\s]|\{)/u.test(
            JSON.stringify(section.content),
          ) ||
          /"(?:translation|definitions|english)":\s*(?:"[^"\s]|\{)/u.test(
            JSON.stringify(optionalExercises ?? []),
          ),
      ),
    [hasAddedTranslations, learningSections],
  );
  async function saveSection(id: string, complete = false) {
    setActive(id);
    try {
      await db.transaction("rw", db.lessonProgress, async () => {
        const existing = await db.lessonProgress.get(lesson.id);
        const studied = new Set(existing?.completedSectionIds ?? []);
        if (complete) {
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
      });
    } catch {
      setMessage(
        "Progress could not be saved. Check browser storage and retry.",
      );
    }
  }
  async function toggleFlag(id: string) {
    setPendingFlagId(id);
    try {
      await toggleStudyMark(id, "flagged");
    } catch {
      setMessage("Section flag could not be saved. Check browser storage and retry.");
    } finally {
      setPendingFlagId(null);
    }
  }
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("resume")) return;
    let cancelled = false;
    void db.lessonProgress.get(lesson.id).then((saved) => {
      if (
        cancelled ||
        !saved ||
        !lesson.sections.some((section) => section.id === saved.lastSectionId)
      ) return;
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
        setResumeNotice(
          "Your saved position is outside Learning; Original source is open.",
        );
      }
    }).catch(() => {
      if (!cancelled) setMessage("Progress could not be read. Check browser storage.");
    });
    return () => {
      cancelled = true;
    };
  }, [lesson.id, lesson.sections, plan]);
  const selectedId = visibleSections.some((section) => section.id === active)
    ? active
    : visibleSections[0]?.id ?? "";
  useEffect(() => {
    if (
      selectedSection.current &&
      !visibleSections.some((section) => section.id === selectedSection.current)
    ) selectedSection.current = null;
  }, [visibleSections]);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (selectedSection.current) {
          const selected = entries.find(
            (entry) => entry.target.id === selectedSection.current,
          );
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
          void db
            .transaction("rw", db.lessonProgress, async () => {
              const existing = await db.lessonProgress.get(lesson.id);
              await db.lessonProgress.put({
                lessonId: lesson.id,
                lessonNumber: lesson.lesson_number,
                lastSectionId: id,
                completedSectionIds: existing?.completedSectionIds ?? [],
                updatedAt: new Date().toISOString(),
              });
            })
            .catch(() =>
              setMessage("Progress could not be saved. Check browser storage."),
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
  }, [lesson.id, lesson.lesson_number, visibleSections]);
  useEffect(() => {
    if (
      !resumeTarget ||
      scrolledResumeTarget.current === resumeTarget ||
      !visibleSections.some((section) => section.id === resumeTarget)
    )
      return;
    document.getElementById(resumeTarget)?.scrollIntoView();
    scrolledResumeTarget.current = resumeTarget;
  }, [resumeTarget, visibleSections]);
  const absentProgress =
    (progress?.lessonId === lesson.id
      ? progress.completedSectionIds.filter(
          (id) => !lesson.sections.some((section) => section.id === id),
        )
      : []
    ).length;
  const completedCore = plan.core.filter(
    (item) =>
      progress?.lessonId === lesson.id &&
      progress.completedSectionIds.includes(item.section.id),
  ).length;
  const sectionTitle = (section: Section) => {
    const translatedTitle =
      mode === "learning" &&
      meanings &&
      !section.title?.en &&
      section.title?.zh
        ? translations[section.title.zh]
        : undefined;
    if (section.title?.en) return { text: section.title.en, lang: "en" };
    if (translatedTitle) return { text: translatedTitle, lang: "en" };
    if (section.title?.zh) {
      return { text: section.title.zh, lang: "zh-Hans" };
    }
    return { text: section.type.replaceAll("_", " "), lang: "en" };
  };
  const sectionIsStudied = (id: string) =>
    progress?.lessonId === lesson.id &&
    progress.completedSectionIds.includes(id);
  const sectionIsFlagged = (id: string) => marks[id]?.flagged ?? false;
  const mapSections = visibleSections.filter(
    (section) => !flaggedOnly || sectionIsFlagged(section.id),
  );
  const flaggedSectionCount = visibleSections.filter((section) =>
    sectionIsFlagged(section.id),
  ).length;
  const progressLoading = progressRecords === undefined || marksLoading;
  const renderSection = (
    section: Section,
    learningEntry?: LearningSection,
    core = false,
  ) => {
    const translatedTitle =
      mode === "learning" &&
      meanings &&
      !section.title?.en &&
      section.title?.zh
        ? translations[section.title.zh]
        : undefined;
    const studied = sectionIsStudied(section.id);
    const flagged = sectionIsFlagged(section.id);
    return (
      <section
        key={section.id}
        id={section.id}
        className="lesson-section"
        data-section-type={section.type}
      >
        <Card className="reading-card">
          <div className="reader-section-heading">
            <div className="reader-section-title">
              <h2>
                {section.title?.en ? (
                  section.title.en
                ) : translatedTitle ? (
                  <span className="meaning learning-translation" lang="en">
                    {translatedTitle}
                  </span>
                ) : (
                  section.type.replaceAll("_", " ")
                )}
              </h2>
              {studied || flagged ? (
                <Badge
                  variant="secondary"
                  className={`study-state${flagged ? " study-flagged" : ""}`}
                  data-state={flagged ? "practiced" : "perfect"}
                >
                  {flagged && studied
                    ? "Flagged · studied"
                    : flagged
                      ? "Flagged"
                      : "Studied"}
                </Badge>
              ) : null}
            </div>
            {section.title?.zh ? (
              <p lang="zh-Hans" className="small muted">
                {section.title.zh}
              </p>
            ) : null}
          </div>
          {learningEntry?.note ? (
            <p className="small muted">{learningEntry.note}</p>
          ) : null}
          {learningEntry?.excludedCount && !learningEntry.note ? (
            <p className="small muted">
              Some source items are outside core study; Original source retains
              the complete record.
            </p>
          ) : null}
          <SectionRenderer
            section={section}
            revision={revision}
            learning={mode === "learning"}
            translations={mode === "learning" ? translations : undefined}
            referenceEntries={
              mode === "learning" ? learningEntry?.referenceEntries : undefined
            }
          />
          {mode === "learning" && learningEntry?.optionalExercises?.length ? (
            <details className="optional-practice">
              <summary>
                Optional exercises ({learningEntry.optionalExercises.length})
              </summary>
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
          <div className="section-actions">
            {mode === "learning" && core ? (
              <Button
                variant="secondary"
                className={studied ? "study-state" : undefined}
                data-state={studied ? "perfect" : undefined}
                aria-pressed={studied}
                onClick={() => void saveSection(section.id, true)}
              >
                {studied ? "Studied · undo" : "Mark studied"}
              </Button>
            ) : null}
            <Button
              variant={flagged ? "secondary" : "ghost"}
              size="lg"
              className={`study-flag-button${flagged ? " study-flagged" : ""}`}
              aria-pressed={flagged}
              disabled={
                marksLoading || Boolean(marksError) || pendingFlagId !== null
              }
              onClick={() => void toggleFlag(section.id)}
            >
              <Bookmark aria-hidden="true" />
              {flagged ? "Remove flag" : "Flag for later"}
            </Button>
            <SourceDetails
              source={section.source}
              verification={section.verification}
              content={section.content}
              id={section.id}
            />
          </div>
        </Card>
      </section>
    );
  };
  return (
    <article
      className={[
        "reader",
        mode === "learning" && !pinyin ? "hide-pinyin" : "",
        mode === "learning" && !meanings ? "hide-meanings" : "",
        preferences?.find((preference) => preference.id === "fontSize")
          ?.value === "large"
          ? "font-large"
          : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <header className="reader-header">
        <Button asChild variant="ghost">
          <a href="/lessons">Back to lessons</a>
        </Button>
        <div className="reader-title-group">
          <h1 className="lesson-title" lang="zh-Hans">
            {lesson.title.zh}
          </h1>
          {lesson.title.pinyin ? (
            <p className="pinyin">{lesson.title.pinyin}</p>
          ) : null}
          <p>{lesson.title.en}</p>
        </div>
        <div className="reader-meta">
          <p className="small muted">
            Lesson {lesson.lesson_number}{" "}
            {lesson.extraction.status !== "completed" ? (
              <Badge variant="secondary" className="status status-warning">
                Extraction {lesson.extraction.status.replaceAll("_", " ")}
              </Badge>
            ) : null}
          </p>
          <SourceDetails
            source={lesson.source}
            extraction={lesson.extraction.status}
            id={lesson.id}
          />
        </div>
      </header>
      <div className="reader-view-controls" role="group" aria-label="Lesson view">
        <Button
          size="lg"
          variant={mode === "learning" ? "default" : "secondary"}
          aria-pressed={mode === "learning"}
          onClick={() => {
            setMode("learning");
            setResumeNotice("");
          }}
        >
          Learning
        </Button>
        <Button
          size="lg"
          variant={mode === "source" ? "default" : "secondary"}
          aria-pressed={mode === "source"}
          onClick={() => {
            setMode("source");
            setResumeNotice("");
          }}
        >
          Original source
        </Button>
      </div>
      {mode === "learning" && meanings && hasAddedTranslations ? (
        <p className="learning-translation-note">
          App-added English translations are learning aids, not textbook
          translations.
        </p>
      ) : null}
      <div className="reader-tools">
        <div className="toolbar">
          <Select
            value={selectedId}
            disabled={!visibleSections.length}
            onValueChange={(id) => {
              selectedSection.current = id;
              document.getElementById(id)?.scrollIntoView();
              void saveSection(id);
            }}
          >
            <SelectTrigger
              aria-label={
                mode === "learning"
                  ? "Jump to a learning section"
                  : "Jump to an original source section"
              }
            >
              <SelectValue placeholder="No sections" />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {visibleSections.map((section) => {
                const translatedTitle =
                  mode === "learning" &&
                  meanings &&
                  !section.title?.en &&
                  section.title?.zh
                    ? translations[section.title.zh]
                    : undefined;
                return (
                  <SelectItem key={section.id} value={section.id}>
                    {section.order}.{" "}
                    {section.title?.en ??
                      translatedTitle ??
                      section.title?.zh ??
                      section.type.replaceAll("_", " ")}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          {mode === "learning" && hasPinyin ? (
            <CheckboxField
              checked={pinyin}
              onCheckedChange={(checked) =>
                void db.preferences
                  .put({ id: "pinyin", value: checked === true })
                  .catch(() => setMessage("Preference could not be saved."))
              }
            >
              Pinyin
            </CheckboxField>
          ) : null}
          {mode === "learning" && hasMeaning ? (
            <CheckboxField
              checked={meanings}
              onCheckedChange={(checked) =>
                void db.preferences
                  .put({ id: "meanings", value: checked === true })
                  .catch(() => setMessage("Preference could not be saved."))
              }
            >
              Meanings
            </CheckboxField>
          ) : null}
        </div>
      </div>
      {visibleSections.length ? (
        <nav
          className="lesson-map"
          aria-label="Section quick navigation"
          aria-busy={progressLoading}
        >
          <div className="lesson-map-heading">
            <div>
              <h2>Sections</h2>
              <p className="small muted">
                Jump to a section and see its saved status.
              </p>
            </div>
            {flaggedSectionCount || flaggedOnly ? (
              <Button
                type="button"
                size="sm"
                variant={flaggedOnly ? "default" : "secondary"}
                aria-pressed={flaggedOnly}
                disabled={progressLoading && !flaggedOnly}
                onClick={() => setFlaggedOnly((current) => !current)}
              >
                {flaggedOnly
                  ? "Show all sections"
                  : `Flagged only (${flaggedSectionCount})`}
              </Button>
            ) : null}
          </div>
          {mapSections.length ? (
            <ul className="lesson-map-items">
              {mapSections.map((section) => {
                const studied = sectionIsStudied(section.id);
                const flagged = sectionIsFlagged(section.id);
                const title = sectionTitle(section);
                const status = progressLoading
                  ? "Loading status"
                  : marksError
                    ? studied
                      ? "Studied · flag status unavailable"
                      : "Status unavailable"
                    : flagged
                      ? studied
                        ? "Flagged · studied"
                        : "Flagged"
                      : studied
                        ? "Studied"
                        : "Unfinished";
                const dataState = flagged
                  ? "practiced"
                  : studied
                    ? "perfect"
                    : "neutral";
                return (
                  <li key={section.id}>
                    <a
                      className={`study-state lesson-map-link${
                        flagged ? " study-flagged" : ""
                      }`}
                      data-state={dataState}
                      aria-current={
                        selectedId === section.id ? "location" : undefined
                      }
                      href={`#${section.id}`}
                      onClick={() => void saveSection(section.id)}
                    >
                      <span className="lesson-map-order">{section.order}</span>
                      <span className="lesson-map-title">
                        <span lang={title.lang}>{title.text}</span>
                      </span>
                      <span className="lesson-map-status">{status}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="small muted" role="status">
              No visible sections are flagged. Show all sections to continue.
            </p>
          )}
          <div
            className="lesson-map-legend"
            role="group"
            aria-label="Section status key"
          >
            <span className="study-state" data-state="perfect">
              Studied
            </span>
            <span className="study-state study-flagged" data-state="practiced">
              Flagged
            </span>
            <span className="study-state" data-state="neutral">
              Unfinished
            </span>
          </div>
        </nav>
      ) : null}
      {mode === "learning" && plan.core.length ? (
        <p className="small muted" aria-live="polite">
          {completedCore} of {plan.core.length} core sections studied
        </p>
      ) : null}
      {message ? <Alert variant="error">{message}</Alert> : null}
      {marksError ? (
        <Alert variant="error">
          {marksError}{" "}
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={retryStudyMarks}
          >
            Retry saved marks
          </Button>
        </Alert>
      ) : null}
      {resumeNotice ? (
        <Alert variant="info" className="resume-source-notice">
          {resumeNotice}
        </Alert>
      ) : null}
      {absentProgress ? (
        <Alert variant="warning" role="status">
          Saved progress refers to {absentProgress} sections absent from this
          source revision. Those records are retained.
        </Alert>
      ) : null}
      {mode === "source" ? (
        lesson.sections.length ? (
          lesson.sections.map((section) => renderSection(section))
        ) : (
          <Alert variant="warning" role="status">
            No sections are supplied in this source record.
          </Alert>
        )
      ) : (
        <>
          {plan.core.map((item) =>
            renderSection(item.section, learningSectionById.get(item.section.id), true),
          )}
      {mode === "learning" &&
      (plan.unavailable.length > 0 || plan.excludedItems > 0) ? (
        <details className="learning-availability">
          <summary>
            Source material outside Learning ({plan.unavailable.length}{" "}
            unavailable, {plan.excludedItems} items outside core study)
          </summary>
          <p>
            Optional/reference items and activities requiring unsupplied source
            materials stay outside core completion. Original source preserves
            the complete textbook record.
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
            Open Original source
          </Button>
        </details>
      ) : null}
          {!plan.core.length &&
          !plan.optional.length &&
          !plan.unavailable.length &&
          !plan.excludedItems ? (
            <Alert variant="info">
              No core or optional material is available in Learning.
            </Alert>
          ) : null}
          {plan.optional.length ? (
            <details
              className="optional-practice"
              open={optionalOpen}
              onToggle={(event) => {
                setOptionalOpen(event.currentTarget.open);
              }}
            >
              <summary>
                Optional practice and reference ({plan.optional.length})
              </summary>
              {plan.optional.map((item) =>
                renderSection(
                  item.section,
                  learningSectionById.get(item.section.id),
                ),
              )}
            </details>
          ) : null}
        </>
      )}
    </article>
  );
}

export function LessonReader(props: {
  lesson: LessonCorpus;
  revision: string;
  translations: LearningTranslations;
  initialMode?: "learning" | "source";
}) {
  return <LessonReaderContent key={props.lesson.id} {...props} />;
}
