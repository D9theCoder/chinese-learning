"use client";

import { useRef, useState } from "react";
import { db, type SelfRating } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Textarea } from "@/components/ui/textarea";
import type { ExerciseDefinition } from "@/lib/exercises/types";
import { selfRatedAttempt, maxAnswerLength } from "@/lib/exercises/attempts";
import { SelfRatingSelect } from "./SelfRatingSelect";
import { AttemptGate } from "./AttemptGate";
import { quietDraftReport, useAttemptDraft, type ExerciseAttemptSession, type Notice } from "./use-exercise-attempt";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

export function SelfRatedExercise({ definition }: { definition: ExerciseDefinition }) {
  return (
    <AttemptGate
      exerciseId={definition.id}
      loading={<T>Loading saved practice…</T>}
      failed={<T>Saved practice could not be read. Check browser storage.</T>}
    >
      {(session) => <SelfRatedForm definition={definition} session={session} />}
    </AttemptGate>
  );
}

function SelfRatedForm({
  definition,
  session,
}: {
  definition: ExerciseDefinition;
  session: ExerciseAttemptSession;
}) {
  const t = useT();
  const { identity, startDraft, markSubmitted } = session;
  const [answer, setAnswer] = useState(session.latest?.answer ?? "");
  const [rating, setRating] = useState<SelfRating | "">(session.latest?.selfRating ?? "");
  const [notice, setNotice] = useState<Notice>(null);
  const answerRef = useRef(answer);
  const itemId = definition.items[0]?.id ?? "response";
  const draft = useAttemptDraft(
    definition.id,
    session,
    () => (answerRef.current ? { [itemId]: answerRef.current } : {}),
    quietDraftReport(setNotice, t),
  );

  function change(value: string) {
    if (identity.current.submitted) startDraft();
    answerRef.current = value;
    setAnswer(value);
    setNotice(null);
    draft.schedule();
  }

  function changeRating(value: SelfRating | "") {
    // Re-rating after a save records a new attempt instead of rewriting it.
    if (identity.current.submitted) startDraft();
    setRating(value);
    setNotice(null);
  }

  async function save() {
    if (!rating) return;
    // Cancel the pending draft first: it would otherwise land after the
    // completed attempt and overwrite it with an ungraded record.
    draft.cancel();
    try {
      await db.exerciseAttempts.put(
        selfRatedAttempt(definition.id, identity.current, answer.trim() ? { [itemId]: answer } : {}, rating),
      );
      markSubmitted();
      setNotice({ text: t("Saved as self-rated practice. No automatic correctness score was applied."), failed: false });
    } catch {
      setNotice({ text: t("Your practice could not be saved. Keep a copy and check browser storage."), failed: true });
    }
  }

  const fieldId = `${definition.id}-self-rated`;
  return (
    <div className="mt-3.5 mb-1">
      <Field
        label={t("Your response")}
        htmlFor={fieldId}
        helpId={`${fieldId}-help`}
        help="Saved on this device as personal practice. This task has no supplied answer key, so it is never given a correctness score."
      >
        <Textarea
          id={fieldId}
          rows={5}
          maxLength={maxAnswerLength}
          value={answer}
          placeholder={t("Write your response here")}
          aria-describedby={`${fieldId}-help`}
          onChange={(event) => change(event.target.value)}
          onBlur={draft.flush}
        />
      </Field>

      <SelfRatingSelect
        id={`${fieldId}-rating`}
        label={t("How did it go?")}
        help="Self-rating is your own judgement. It does not enroll review cards or mark the section studied."
        value={rating}
        onChange={changeRating}
      />

      <div className="flex flex-wrap gap-2.5 my-3.5">
        <Button type="button" className="h-auto min-h-11" disabled={!rating} onClick={() => void save()}>
          <T>Save self-rated practice</T>
        </Button>
      </div>

      {notice ? <Alert variant={notice.failed ? "error" : "success"}>{notice.text}</Alert> : null}
    </div>
  );
}
