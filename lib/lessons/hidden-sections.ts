import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";

/**
 * Textbook content the app does not show. The canonical corpus, IDs and
 * indexes stay untouched; the learning surfaces (Lessons reader, Express
 * runner, progress counts, flagged lookups) read lessons through
 * `withoutHiddenContent`, so hidden items never reach them.
 */

type HiddenReason = "tone-drill";

/**
 * Whole exercises, keyed by canonical exercise ID.
 *
 * The three `pe02` records are printed exercise 2 of the phonetics exercises
 * (the four-tone chant, track 1-2). They hold only a prompt and `tone_drills`,
 * so the whole exercise goes. Printed numbers are not renumbered.
 */
export const HIDDEN_EXERCISES: Readonly<Record<string, HiddenReason>> = {
  "dc2-ec1-l01-pe02": "tone-drill",
  "dc2-ec1-l02-pe02": "tone-drill",
  "dc2-ec1-l03-pe02": "tone-drill",
};

function filterExercises(section: Section): Section {
  const exercises = section.content.exercises;
  if (!Array.isArray(exercises)) return section;
  const kept = exercises.filter(
    (exercise) =>
      !(
        exercise &&
        typeof exercise === "object" &&
        typeof (exercise as { id?: unknown }).id === "string" &&
        Object.hasOwn(HIDDEN_EXERCISES, (exercise as { id: string }).id)
      ),
  );
  if (kept.length === exercises.length) return section;
  return { ...section, content: { ...section.content, exercises: kept } };
}

/**
 * Returns a copy of the lesson without hidden exercises.
 * Never mutates the (frozen, cached) source lesson.
 */
export function withoutHiddenContent(lesson: LessonCorpus): LessonCorpus {
  return {
    ...lesson,
    sections: lesson.sections.map((section) =>
      section.type === "phonetics" || section.type === "exercise" ? filterExercises(section) : section,
    ),
  };
}
