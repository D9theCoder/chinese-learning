"use client";
import { useEffect, useState, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import { db } from "@/lib/storage/db.client";
import { SectionRenderer } from "./SectionRenderer";
import { SourceDetails } from "./SourceDetails";
import { Button } from "@/components/ui/button";

export function LessonReader({
  lesson,
  revision,
}: {
  lesson: LessonCorpus;
  revision: string;
}) {
  const [message, setMessage] = useState("");
  const preferences = useLiveQuery(() => db.preferences.toArray());
  const progress = useLiveQuery(
    () => db.lessonProgress.get(lesson.id),
    [lesson.id],
  );
  const [active, setActive] = useState(lesson.sections[0]?.id ?? "");
  const didRestore = useRef(false);
  const pinyin =
    preferences?.find((preference) => preference.id === "pinyin")?.value !==
    false;
  const meanings =
    preferences?.find((preference) => preference.id === "meanings")?.value !==
    false;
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
  useEffect(() => {
    if (didRestore.current || !progress) return;
    didRestore.current = true;
    if (new URLSearchParams(window.location.search).has("resume"))
      document.getElementById(progress.lastSectionId)?.scrollIntoView();
  }, [progress]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.find((entry) => entry.isIntersecting);
        if (entry) {
          if (timer) clearTimeout(timer);
          timer = setTimeout(() => {
            setActive(entry.target.id);
            void db
              .transaction("rw", db.lessonProgress, async () => {
                const existing = await db.lessonProgress.get(lesson.id);
                await db.lessonProgress.put({
                  lessonId: lesson.id,
                  lessonNumber: lesson.lesson_number,
                  lastSectionId: entry.target.id,
                  completedSectionIds: existing?.completedSectionIds ?? [],
                  updatedAt: new Date().toISOString(),
                });
              })
              .catch(() =>
                setMessage(
                  "Progress could not be saved. Check browser storage.",
                ),
              );
          }, 250);
        }
      },
      { rootMargin: "-15% 0px -65% 0px", threshold: 0 },
    );
    for (const section of lesson.sections) {
      const target = document.getElementById(section.id);
      if (target) observer.observe(target);
    }
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [lesson.id, lesson.lesson_number, lesson.sections]);
  const absentProgress =
    progress?.completedSectionIds.filter(
      (id) => !lesson.sections.some((section) => section.id === id),
    ).length ?? 0;
  const hasPinyin = lesson.sections.some((section) =>
    /"(?:pinyin|\w+_pinyin)":\s*"[^"\s]/u.test(JSON.stringify(section.content)),
  );
  const hasMeaning = lesson.sections.some((section) =>
    /"(?:translation|definitions|english)":\s*(?:"[^"\s]|\{)/u.test(
      JSON.stringify(section.content),
    ),
  );
  return (
    <article
      className={`reader ${pinyin ? "" : "hide-pinyin"} ${meanings ? "" : "hide-meanings"} ${preferences?.find((preference) => preference.id === "fontSize")?.value === "large" ? "font-large" : ""}`}
    >
      <a className="button button-ghost" href="/lessons">
        Back to lessons
      </a>
      <h1 className="lesson-title" lang="zh-Hans">
        {lesson.title.zh}
      </h1>
      {lesson.title.pinyin ? (
        <p className="pinyin">{lesson.title.pinyin}</p>
      ) : null}
      <p>{lesson.title.en}</p>
      <p className="small muted">
        Lesson {lesson.lesson_number} · Extraction:{" "}
        {lesson.extraction.status.replaceAll("_", " ")}
      </p>
      <SourceDetails
        source={lesson.source}
        extraction={lesson.extraction.status}
        id={lesson.id}
      />
      <div className="reader-tools">
        <div className="toolbar">
          <select
            aria-label="Jump to a source section"
            value={active}
            onChange={(event) => {
              const id = event.target.value;
              document.getElementById(id)?.scrollIntoView();
              void saveSection(id);
            }}
          >
            {lesson.sections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.order}.{" "}
                {section.title?.en ??
                  section.title?.zh ??
                  section.type.replaceAll("_", " ")}
              </option>
            ))}
          </select>
          {hasPinyin ? (
            <label>
              <input
                type="checkbox"
                checked={pinyin}
                onChange={(event) =>
                  void db.preferences
                    .put({ id: "pinyin", value: event.target.checked })
                    .catch(() => setMessage("Preference could not be saved."))
                }
              />
              Pinyin
            </label>
          ) : null}
          {hasMeaning ? (
            <label>
              <input
                type="checkbox"
                checked={meanings}
                onChange={(event) =>
                  void db.preferences
                    .put({ id: "meanings", value: event.target.checked })
                    .catch(() => setMessage("Preference could not be saved."))
                }
              />
              Meanings
            </label>
          ) : null}
        </div>
      </div>
      {message ? (
        <p className="notice error" role="status">
          {message}
        </p>
      ) : null}
      {absentProgress ? (
        <p className="notice">
          Saved progress refers to {absentProgress} sections absent from this
          source revision. Those records are retained.
        </p>
      ) : null}
      {lesson.sections.length ? (
        lesson.sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="lesson-section"
            data-section-type={section.type}
          >
            <h2>{section.title?.en ?? section.type.replaceAll("_", " ")}</h2>
            {section.title?.zh ? (
              <p lang="zh-Hans" className="small muted">
                {section.title.zh}
              </p>
            ) : null}
            <SectionRenderer section={section} revision={revision} />
            <div className="section-actions">
              <Button
                variant="secondary"
                aria-pressed={
                  progress?.completedSectionIds.includes(section.id) ?? false
                }
                onClick={() => void saveSection(section.id, true)}
              >
                {progress?.completedSectionIds.includes(section.id)
                  ? "Studied · undo"
                  : "Mark studied"}
              </Button>
              <SourceDetails
                source={section.source}
                verification={section.verification}
                id={section.id}
              />
            </div>
          </section>
        ))
      ) : (
        <p className="notice">
          No sections are supplied in this source record.
        </p>
      )}
      <a
        className="button button-secondary"
        href={`/downloads?lesson=${lesson.lesson_number}`}
      >
        Save this lesson for offline study
      </a>
    </article>
  );
}
