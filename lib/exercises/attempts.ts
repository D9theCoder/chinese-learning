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
      .slice(0, 10000),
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
