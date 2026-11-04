"use client";
import { useEffect, useRef, useState } from "react";
import { db, type ExerciseAttempt } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Textarea } from "@/components/ui/textarea";
import { useT, useStableT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

export function ExerciseResponse({ exerciseId }: { exerciseId: string }) {
  const t = useT();
  const tStable = useStableT();
  const [answer, setAnswer] = useState("");
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const draft = useRef<ExerciseAttempt | null>(null);
  const edited = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    let active = true;
    void db.exerciseAttempts
      .where("exerciseId")
      .equals(exerciseId)
      .sortBy("createdAt")
      .then((attempts) => {
        const latest = attempts.at(-1);
        if (active && !edited.current && latest) {
          draft.current = latest;
          setAnswer(latest.answer);
        }
      })
      .catch(() => {
        if (active) {
          setFailed(true);
          setMessage(
            tStable("Saved responses could not be read. Check browser storage."),
          );
        }
      });
    return () => {
      active = false;
      if (timer.current) clearTimeout(timer.current);
      if (draft.current && edited.current)
        void db.exerciseAttempts.put(draft.current).catch(() => {});
    };
  }, [exerciseId, tStable]);
  async function persist(completed: boolean) {
    if (!draft.current) return;
    try {
      await db.exerciseAttempts.put({ ...draft.current, completed, updatedAt: new Date().toISOString() });
      setFailed(false);
      setMessage(
        completed
          ? t("Response saved. This exercise is ungraded.")
          : t("Draft saved on this device."),
      );
    } catch {
      setFailed(true);
      setMessage(
        t("Your response could not be saved. Keep a copy and check browser storage."),
      );
    }
  }
  function change(value: string) {
    edited.current = true;
    setAnswer(value);
    draft.current = {
      id: draft.current?.completed
        ? crypto.randomUUID()
        : (draft.current?.id ?? crypto.randomUUID()),
      exerciseId,
      answer: value,
      createdAt: draft.current?.completed
        ? new Date().toISOString()
        : (draft.current?.createdAt ?? new Date().toISOString()),
      completed: false,
      updatedAt: new Date().toISOString(),
      grading: "ungraded",
    };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void persist(false), 150);
  }
  return (
    <div className="source-group">
      <Field
        label={t("Your response to this exercise")}
        htmlFor={`response-${exerciseId}`}
        helpId={`response-help-${exerciseId}`}
        help="You can number your answers to match the source questions. No source answer key is provided; responses are saved as personal practice, without a correctness score."
      >
        <Textarea
          id={`response-${exerciseId}`}
          aria-describedby={`response-help-${exerciseId}`}
          rows={4}
          value={answer}
          onBlur={() => {
            if (timer.current) clearTimeout(timer.current);
            void persist(false);
          }}
          onChange={(event) => change(event.target.value)}
          maxLength={10000}
          placeholder={t("Write your response here")}
        />
      </Field>
      <Button
        variant="secondary"
        onClick={() => {
          if (timer.current) clearTimeout(timer.current);
          void persist(true);
        }}
        disabled={!answer.trim()}
      >
        <T>Save response</T>
      </Button>
      {message ? (
        <Alert
          variant={failed ? "error" : "success"}
          role={failed ? undefined : "status"}
        >
          {message}
        </Alert>
      ) : null}
    </div>
  );
}
