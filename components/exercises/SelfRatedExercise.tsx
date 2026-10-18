"use client";

import { useRef, useState } from "react";
import { db, type SelfRating } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Textarea } from "@/components/ui/textarea";
import type { ExerciseDefinition } from "@/lib/exercises/types";
import { draftAttempt, selfRatedAttempt } from "@/lib/exercises/attempts";
import {
  useExerciseAttempt,
  type ExerciseAttemptSession,
} from "./use-exercise-attempt";

const RATINGS: readonly SelfRating[] = ["not_yet", "almost", "confident"];
function isRating(value: string): value is SelfRating {
  return value === "not_yet" || value === "almost" || value === "confident";
}
const RATING_LABELS: Record<SelfRating, string> = {
  not_yet: "Not yet — needs more practice",
  almost: "Almost there",
  confident: "Confident",
};

export function SelfRatedExercise({
  definition,
}: {
  definition: ExerciseDefinition;
}) {
  const session = useExerciseAttempt(definition.id);
  if (!session.loaded && !session.failed)
    return <p className="small muted">Loading saved practice…</p>;
  return (
    <>
      {session.failed ? (
        <Alert variant="error">
          Saved practice could not be read. Check browser storage.
        </Alert>
      ) : null}
      <SelfRatedForm
        key={session.latest?.id ?? "new"}
        definition={definition}
        session={session}
      />
    </>
  );
}

function SelfRatedForm({
  definition,
  session,
}: {
  definition: ExerciseDefinition;
  session: ExerciseAttemptSession;
}) {
  const { identity, startDraft, markSubmitted } = session;
  const [answer, setAnswer] = useState(session.latest?.answer ?? "");
  const [rating, setRating] = useState<SelfRating | "">(
    session.latest?.selfRating ?? "",
  );
  const [message, setMessage] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const answerRef = useRef(answer);
  const timer = useRef<number | undefined>(undefined);
  const itemId = definition.items[0]?.id ?? "response";

  function change(value: string) {
    if (identity.current.submitted) startDraft();
    answerRef.current = value;
    setAnswer(value);
    setMessage("");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (identity.current.submitted) return;
      void db.exerciseAttempts
        .put(
          draftAttempt(
            definition.id,
            identity.current,
            value ? { [itemId]: value } : {},
          ),
        )
        .catch(() => {});
    }, 300);
  }

  async function save() {
    if (!rating) return;
    try {
      await db.exerciseAttempts.put(
        selfRatedAttempt(
          definition.id,
          identity.current,
          answer.trim() ? { [itemId]: answer } : {},
          rating,
        ),
      );
      markSubmitted();
      window.clearTimeout(timer.current);
      setSaveFailed(false);
      setMessage(
        "Saved as self-rated practice. No automatic correctness score was applied.",
      );
    } catch {
      setSaveFailed(true);
      setMessage(
        "Your practice could not be saved. Keep a copy and check browser storage.",
      );
    }
  }

  const fieldId = `${definition.id}-self-rated`;
  return (
    <div className="exercise-runner">
      <Field
        label="Your response"
        htmlFor={fieldId}
        helpId={`${fieldId}-help`}
        help="Saved on this device as personal practice. This task has no supplied answer key, so it is never given a correctness score."
      >
        <Textarea
          id={fieldId}
          rows={5}
          maxLength={10000}
          value={answer}
          placeholder="Write your response here"
          aria-describedby={`${fieldId}-help`}
          onChange={(event) => change(event.target.value)}
          onBlur={() => {
            window.clearTimeout(timer.current);
            void db.exerciseAttempts
                .put(
                  draftAttempt(
                    definition.id,
                    identity.current,
                    answerRef.current ? { [itemId]: answerRef.current } : {},
                  ),
                )
                .catch(() => {});
          }}
        />
      </Field>

      <Field
        label="How did it go?"
        htmlFor={`${fieldId}-rating`}
        helpId={`${fieldId}-rating-help`}
        help="Self-rating is your own judgement. It does not enroll review cards or mark the section studied."
      >
        <NativeSelect
          id={`${fieldId}-rating`}
          value={rating}
          aria-describedby={`${fieldId}-rating-help`}
          onChange={(event) =>
            setRating(isRating(event.target.value) ? event.target.value : "")
          }
        >
          <NativeSelectOption value="">Choose a self-rating</NativeSelectOption>
          {RATINGS.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {RATING_LABELS[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>

      <div className="exercise-actions">
        <Button
          type="button"
          disabled={!rating}
          onClick={() => void save()}
        >
          Save self-rated practice
        </Button>
      </div>

      {message ? (
        <Alert variant={saveFailed ? "error" : "success"}>{message}</Alert>
      ) : null}
    </div>
  );
}
