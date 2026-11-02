"use client";

import { useRef, useState } from "react";
import { db, type SelfRating } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Textarea } from "@/components/ui/textarea";
import type { ExerciseDefinition } from "@/lib/exercises/types";
import { draftAttempt, selfRatedAttempt } from "@/lib/exercises/attempts";
import { SelfRatingSelect } from "./SelfRatingSelect";
import {
  useDraftSaver,
  useExerciseAttempt,
  type ExerciseAttemptSession,
} from "./use-exercise-attempt";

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
  const itemId = definition.items[0]?.id ?? "response";
  const draft = useDraftSaver(() => {
    // A submitted attempt is immutable; only an open draft is saved.
    if (identity.current.submitted) return;
    const value = answerRef.current;
    void db.exerciseAttempts
      .put(
        draftAttempt(definition.id, identity.current, value ? { [itemId]: value } : {}),
      )
      .catch(() => {});
  });

  function change(value: string) {
    if (identity.current.submitted) startDraft();
    answerRef.current = value;
    setAnswer(value);
    setMessage("");
    draft.schedule();
  }

  function changeRating(value: SelfRating | "") {
    // Re-rating after a save records a new attempt instead of rewriting it.
    if (identity.current.submitted) startDraft();
    setRating(value);
    setMessage("");
  }

  async function save() {
    if (!rating) return;
    // Cancel the pending draft first: it would otherwise land after the
    // completed attempt and overwrite it with an ungraded record.
    draft.cancel();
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
          onBlur={draft.flush}
        />
      </Field>

      <SelfRatingSelect
        id={`${fieldId}-rating`}
        label="How did it go?"
        help="Self-rating is your own judgement. It does not enroll review cards or mark the section studied."
        value={rating}
        onChange={changeRating}
      />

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
