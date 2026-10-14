"use client";
import { useEffect, useState, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import { db } from "@/lib/storage/db.client";
import { SectionRenderer } from "./SectionRenderer";
import { SourceDetails } from "./SourceDetails";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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
  const selectedSection = useRef<string | null>(null);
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
        if (selectedSection.current) {
          const selected = entries.find(
            (entry) => entry.target.id === selectedSection.current,
          );
          if (!selected || selected.isIntersecting) return;
          selectedSection.current = null;
        }
        const entry = entries.find((entry) => entry.isIntersecting);
        if (entry) {
          if (timer) clearTimeout(timer);
          timer = setTimeout(() => {
            if (selectedSection.current) return;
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
      <div className="reader-tools">
        <div className="toolbar">
          <Select
            value={active}
            disabled={!lesson.sections.length}
            onValueChange={(id) => {
              selectedSection.current = id;
              document.getElementById(id)?.scrollIntoView();
              void saveSection(id);
            }}
          >
            <SelectTrigger aria-label="Jump to a source section">
              <SelectValue placeholder="No source sections" />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {lesson.sections.map((section) => (
                <SelectItem key={section.id} value={section.id}>
                  {section.order}.{" "}
                  {section.title?.en ??
                    section.title?.zh ??
                    section.type.replaceAll("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hasPinyin ? (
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
          {hasMeaning ? (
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
      {message ? <Alert variant="error">{message}</Alert> : null}
      {absentProgress ? (
        <Alert variant="warning" role="status">
          Saved progress refers to {absentProgress} sections absent from this
          source revision. Those records are retained.
        </Alert>
      ) : null}
      {lesson.sections.length ? (
        lesson.sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="lesson-section"
            data-section-type={section.type}
          >
            <Card className="reading-card">
              <div className="reader-section-heading">
                <h2>{section.title?.en ?? section.type.replaceAll("_", " ")}</h2>
                {section.title?.zh ? (
                  <p lang="zh-Hans" className="small muted">
                    {section.title.zh}
                  </p>
                ) : null}
              </div>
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
                  content={section.content}
                  id={section.id}
                />
              </div>
            </Card>
          </section>
        ))
      ) : (
        <Alert variant="warning" role="status">
          No sections are supplied in this source record.
        </Alert>
      )}
      <Button asChild variant="secondary">
        <a href={`/downloads?lesson=${lesson.lesson_number}`}>
          Save this lesson for offline study
        </a>
      </Button>
    </article>
  );
}
