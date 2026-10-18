"use client";

import { useMemo } from "react";
import type { SourceObject } from "@/lib/corpus/content";
import { readExercise } from "@/lib/exercises/types";
import { ExerciseResponse } from "./ExerciseResponse";
import { ScoredExercise } from "./ScoredExercise";
import { SelfRatedExercise } from "./SelfRatedExercise";
import { SpeakingExercise } from "./SpeakingExercise";

/**
 * Dispatches per exercise type. Exercises without supplied keys keep the
 * original ungraded free-text form and its wording.
 */
export function ExerciseRunner({
  exercise,
  revision,
}: {
  exercise: SourceObject;
  revision: string;
}) {
  const definition = useMemo(() => readExercise(exercise), [exercise]);
  if (definition.scorable)
    return definition.scoring?.mode === "transcript_match" ? (
      <SpeakingExercise definition={definition} revision={revision} scored />
    ) : (
      <ScoredExercise definition={definition} revision={revision} />
    );
  if (definition.exerciseType === "speaking")
    return (
      <SpeakingExercise
        definition={definition}
        revision={revision}
        scored={false}
      />
    );
  if (
    definition.exerciseType === "writing" ||
    definition.exerciseType === "other" ||
    definition.scoring?.mode === "self_rated"
  )
    return <SelfRatedExercise definition={definition} />;
  return <ExerciseResponse exerciseId={definition.id} />;
}
