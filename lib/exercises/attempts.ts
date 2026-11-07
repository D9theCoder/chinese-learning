import type {
  ExerciseAttempt,
  SelfRating,
} from "@/lib/storage/db.client";
import {
  EVALUATOR_VERSION,
  type ExerciseResponseMap,
  type ExerciseScore,
} from "./scoring";

export type AttemptIdentity = { id: string; createdAt: string };

/** Longest answer a field accepts; saved answers are capped to the same length. */
export const maxAnswerLength = 10_000;

/** The per-item responses a saved attempt carries, keyed by item ID. */
export function savedResponses(
  attempt: ExerciseAttempt | null | undefined,
): ExerciseResponseMap {
  return Object.fromEntries(
    (attempt?.responses ?? []).map((entry) => [entry.itemId, entry.value]),
  );
}

/**
 * Reads a submitted score back from storage. Per-item results only travel with
 * the answers that produced them: when the source or evaluator changed, the
 * historical score stays visible but obsolete correctness does not attach to
 * the current inputs.
 */
export function readSavedScore(
  attempt: ExerciseAttempt | null | undefined,
  revision: string,
): { score: ExerciseScore; stale: boolean } | null {
  if (!attempt || !attempt.completed || attempt.grading !== "scored")
    return null;
  const { score, earnedPoints, maxPoints } = attempt;
  if (
    typeof score !== "number" ||
    typeof earnedPoints !== "number" ||
    typeof maxPoints !== "number"
  )
    return null;
  const stale =
    attempt.corpusRevision !== revision ||
    attempt.evaluatorVersion !== EVALUATOR_VERSION;
  return {
    score: {
      score,
      earnedPoints,
      maxPoints,
      results: stale ? [] : (attempt.itemResults ?? []),
    },
    stale,
  };
}

export function hasResponse(responses: ExerciseResponseMap) {
  return Object.values(responses).some((value) =>
    Array.isArray(value) ? value.some((entry) => entry.trim()) : value.trim(),
  );
}

/** Shared attempt shape: drafts stay ungraded; submissions carry their proof. */
function attemptPayload(
  exerciseId: string,
  identity: AttemptIdentity,
  responses: ExerciseResponseMap,
  extra: Partial<ExerciseAttempt> = {},
): ExerciseAttempt {
  const values = Object.values(responses).flatMap((value) =>
    Array.isArray(value) ? value : [value],
  );
  return {
    id: identity.id,
    exerciseId,
    answer: values
      .filter((value) => value.trim())
      .join("\n")
      .slice(0, maxAnswerLength),
    createdAt: identity.createdAt,
    updatedAt: new Date().toISOString(),
    completed: false,
    grading: "ungraded",
    responses: Object.entries(responses).map(([itemId, value]) => ({
      itemId,
      value,
    })),
    ...extra,
  };
}

export function draftAttempt(
  exerciseId: string,
  identity: AttemptIdentity,
  responses: ExerciseResponseMap,
): ExerciseAttempt {
  return attemptPayload(exerciseId, identity, responses);
}

/** A submitted free-text response to an exercise that has no answer key. */
export function ungradedAttempt(
  exerciseId: string,
  identity: AttemptIdentity,
  responses: ExerciseResponseMap,
): ExerciseAttempt {
  return attemptPayload(exerciseId, identity, responses, { completed: true });
}

export function scoredAttempt(
  exerciseId: string,
  identity: AttemptIdentity,
  responses: ExerciseResponseMap,
  score: ExerciseScore,
  revision: string,
): ExerciseAttempt {
  return attemptPayload(exerciseId, identity, responses, {
    completed: true,
    grading: "scored",
    score: score.score,
    maxPoints: score.maxPoints,
    earnedPoints: score.earnedPoints,
    itemResults: score.results,
    evaluatorVersion: EVALUATOR_VERSION,
    corpusRevision: revision,
  });
}

export function selfRatedAttempt(
  exerciseId: string,
  identity: AttemptIdentity,
  responses: ExerciseResponseMap,
  rating: SelfRating,
): ExerciseAttempt {
  return attemptPayload(exerciseId, identity, responses, {
    completed: true,
    grading: "self_rated",
    selfRating: rating,
  });
}
