"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Textarea } from "@/components/ui/textarea";
import { ungradedAttempt, maxAnswerLength } from "@/lib/exercises/attempts";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { AttemptGate } from "./AttemptGate";
import { useAttemptDraft, type ExerciseAttemptSession, type Notice } from "./use-exercise-attempt";

const itemId = "response";

/** Free-text response for exercises without a supplied key; saved, never scored. */
export function ExerciseResponse({ exerciseId }: { exerciseId: string }) {
  return (
    <AttemptGate
      exerciseId={exerciseId}
      loading={<T>Loading saved responses…</T>}
      failed={<T>Saved responses could not be read. Check that this browser allows site data.</T>}
    >
      {(session) => <ResponseForm exerciseId={exerciseId} session={session} />}
    </AttemptGate>
  );
}

function ResponseForm({ exerciseId, session }: { exerciseId: string; session: ExerciseAttemptSession }) {
  const t = useT();
  const [answer, setAnswer] = useState(session.latest?.answer ?? "");
  const [notice, setNotice] = useState<Notice>(null);
  const answerRef = useRef(answer);
  const draft = useAttemptDraft(
    exerciseId,
    session,
    () => ({ [itemId]: answerRef.current }),
    (saved) =>
      setNotice(
        saved
          ? { text: t("Draft saved on this device."), failed: false }
          : { text: t("Your response could not be saved. Keep a copy, then check that this browser can save site data."), failed: true },
      ),
  );
  function change(value: string) {
    if (session.identity.current.submitted) session.startDraft();
    answerRef.current = value;
    setAnswer(value);
    draft.schedule();
  }
  async function save() {
    draft.cancel();
    try {
      await session.submit((identity) => ungradedAttempt(exerciseId, identity, { [itemId]: answerRef.current }));
      setNotice({ text: t("Response saved. This exercise is not graded."), failed: false });
    } catch {
      setNotice({ text: t("Your response could not be saved. Keep a copy, then check that this browser can save site data."), failed: true });
    }
  }
  return (
    <div className="mt-3.5 mb-1 grid gap-3">
      <Field
        label={t("Your response to this exercise")}
        htmlFor={`response-${exerciseId}`}
        helpId={`response-help-${exerciseId}`}
        help={t("Number your answers to match the questions. This exercise has no answer key, so your response is saved but not scored.")}
      >
        <Textarea
          id={`response-${exerciseId}`}
          aria-describedby={`response-help-${exerciseId}`}
          rows={4}
          value={answer}
          onBlur={draft.flush}
          onChange={(event) => change(event.target.value)}
          maxLength={maxAnswerLength}
          placeholder={t("Write your response here")}
        />
      </Field>
      <div className="flex flex-wrap gap-2.5">
        <Button type="button" variant="secondary" onClick={() => void save()} disabled={!answer.trim()}>
          <T>Save response</T>
        </Button>
      </div>
      {notice ? (
        <Alert variant={notice.failed ? "error" : "success"} role={notice.failed ? undefined : "status"}>
          {notice.text}
        </Alert>
      ) : null}
    </div>
  );
}
