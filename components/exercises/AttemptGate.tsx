"use client";

import { Fragment, type ReactNode } from "react";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { useExerciseAttempt, type ExerciseAttemptSession } from "./use-exercise-attempt";

/**
 * Loads an exercise's latest attempt, then renders the form. The form is keyed
 * by that attempt so it starts from the saved answers.
 */
export function AttemptGate({
  exerciseId,
  loading,
  failed,
  children,
}: {
  exerciseId: string;
  loading: ReactNode;
  failed: ReactNode;
  children(session: ExerciseAttemptSession): ReactNode;
}) {
  const session = useExerciseAttempt(exerciseId);
  if (session.status === "loading") return <p className="text-(length:--type-label) text-muted-foreground">{loading}</p>;
  return (
    <>
      {session.status === "failed" ? <Alert variant="error">{failed}</Alert> : null}
      <Fragment key={session.latest?.id ?? "new"}>{children(session)}</Fragment>
    </>
  );
}

/** Alert tone for a 0–100 practice score. */
export function scoreTone(score: number) {
  return score === 100 ? "success" : score === 0 ? "warning" : "info";
}
