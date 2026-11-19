"use client";

import { useId, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { SourceObject } from "@/lib/corpus/content";
import { text } from "@/lib/corpus/content";
import type { LearningTranslations } from "@/lib/learning/translations";
import { displayExercise, readExercise } from "@/lib/exercises/types";
import { db } from "@/lib/storage/db.client";
import { SourceContent } from "@/components/source/SourceContent";
import { ExerciseRunner } from "@/components/exercises/ExerciseRunner";
import { Button } from "@/components/ui/button";
import { StatusMark } from "@/components/ui/status-mark";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { T } from "@/components/ui/T";
import { useT } from "@/lib/i18n/LanguageProvider";
import { ExerciseHeading } from "./ExerciseHeading";

const exerciseBlockClass = "source-group mb-6 last:mb-0";

const ANSWER_KEY_FIELDS = [
  "answers",
  "blanks",
  "answer_orders",
  "scoring",
  "answer_provenance",
  "answer",
  "explanation_en",
] as const;

/** Exercise fields printed as the heading (or provenance) rather than content. */
const EXERCISE_HEADING_FIELDS = [
  "id",
  "number",
  "prompt_zh",
  "prompt_en",
  "track_indicator",
  "exercise_type",
  "answer_status",
] as const;

export function exerciseBody(exercise: SourceObject): SourceObject {
  const copy = { ...exercise };
  for (const key of EXERCISE_HEADING_FIELDS) delete copy[key];
  return copy;
}

/** Strips answer-key metadata so printed exercises stay readable in the book without answers or inputs. */
export function printedExerciseContent(exercise: SourceObject): SourceObject {
  const copy = structuredClone(exercise);
  const strip = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const entry of value) strip(entry);
      return;
    }
    if (value === null || typeof value !== "object") return;
    const target = value as SourceObject;
    for (const key of ANSWER_KEY_FIELDS) delete target[key];
    for (const child of Object.values(target)) strip(child);
  };
  strip(copy);
  return copy;
}

/**
 * Renders one textbook exercise inside a lesson section.
 *
 * Resting state stays faithful to the printed textbook (with answer keys
 * stripped). Clicking "Practise this" opens the interactive runner directly in
 * place inside a quiet muted tray, without leaving the lesson page.
 */
export function LessonExercise({
  exercise,
  sectionId,
  index,
  sectionContext,
  revision,
  translations,
  learning,
  sectionHidden = false,
  autoPractice = false,
}: {
  exercise: SourceObject;
  sectionId: string;
  index: number;
  sectionContext: string;
  revision: string;
  translations?: LearningTranslations;
  learning?: boolean;
  sectionHidden?: boolean;
  autoPractice?: boolean;
}) {
  const t = useT();
  const panelId = useId();
  const exerciseId = text(exercise.id);
  const autoKey = `${exerciseId ?? ""}:${autoPractice ? "1" : "0"}`;
  const [manualToggle, setManualToggle] = useState<{ key: string; open: boolean } | null>(null);
  const practising = Boolean(exerciseId) && (manualToggle?.key === autoKey ? manualToggle.open : autoPractice);

  const definition = useMemo(() => readExercise(exercise), [exercise]);
  const printedBody = useMemo(() => exerciseBody(printedExerciseContent(exercise)), [exercise]);
  const practiceBody = useMemo(
    () => exerciseBody(displayExercise(exercise, definition)),
    [exercise, definition],
  );

  const latestCompleted = useLiveQuery(async () => {
    if (!exerciseId) return null;
    try {
      const attempts = await db.exerciseAttempts.where("exerciseId").equals(exerciseId).toArray();
      const completed = attempts
        .filter((entry) => entry.completed)
        .sort((left, right) => (right.updatedAt ?? right.createdAt).localeCompare(left.updatedAt ?? left.createdAt));
      return completed[0] ?? null;
    } catch {
      return null;
    }
  }, [exerciseId]);

  const heading =
    exercise.number !== undefined
      ? t("Exercise {number}", { number: String(exercise.number) })
      : t("Source exercise");
  const contextLabel = `${sectionContext} · ${exercise.number !== undefined ? heading : `${heading} ${index + 1}`}`;
  const promptZh = text(exercise.prompt_zh);
  const hasPracticeBody = Object.keys(practiceBody).length > 0;

  return (
    <div
      className={exerciseBlockClass}
      id={exerciseId ? `source-${exerciseId}` : undefined}
      data-practising={practising ? "" : undefined}
    >
      <ExerciseHeading
        id={exerciseId ?? `${sectionId}:${index}`}
        number={exercise.number as string | number | undefined}
        promptZh={promptZh}
        fallbackTitle={heading}
        promptEn={text(exercise.prompt_en)}
        action={
          exerciseId ? (
            practising ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-expanded={true}
                aria-controls={panelId}
                aria-label={`${t("Show printed")}: ${heading}`}
                onClick={() => setManualToggle({ key: autoKey, open: false })}
              >
                <T>Show printed</T>
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-expanded={false}
                aria-controls={panelId}
                aria-label={`${t("Practise this")}: ${heading}`}
                onClick={() => setManualToggle({ key: autoKey, open: true })}
              >
                <T>Practise this</T>
              </Button>
            )
          ) : null
        }
      />
      {latestCompleted ? (
        <div className="mb-2 flex items-center gap-2 text-(length:--type-label) text-muted-foreground tabular-nums">
          <StatusMark state="done">
            {latestCompleted.grading === "scored" && typeof latestCompleted.score === "number" ? (
              <>
                <T>Score</T> {latestCompleted.score} / 100
              </>
            ) : (
              <T>Practised</T>
            )}
          </StatusMark>
        </div>
      ) : null}

      {practising && exerciseId ? (
        <div id={panelId} className="exercise-practice-tray">
          {hasPracticeBody ? (
            <SourceContent
              context={contextLabel}
              pronunciation
              presentation={learning ? "learning" : "source"}
              value={practiceBody}
              translations={translations}
            />
          ) : null}
          {!sectionHidden ? <ExerciseRunner exercise={exercise} revision={revision} /> : null}
        </div>
      ) : (
        <SourceContent
          context={contextLabel}
          pronunciation
          presentation={learning ? "learning" : "source"}
          value={printedBody}
          translations={translations}
        />
      )}

      {!exerciseId ? (
        <Alert variant="info" className="mt-3">
          <T>This exercise has no canonical ID.</T>
        </Alert>
      ) : null}
    </div>
  );
}
