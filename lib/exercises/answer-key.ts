import { object, records, text } from "@/lib/corpus/content";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";

/** Item ID to answer word, from a book's `answer-key-ai-draft.json`. */
export type AnswerKey = ReadonlyMap<string, string>;

export function readAnswerKey(file: unknown): AnswerKey {
  return new Map(
    records(object(file).lessons)
      .flatMap((lesson) => records(lesson.exercises))
      .flatMap((exercise) => records(exercise.items))
      .flatMap((item) => {
        const id = text(item.item_id);
        const word = text(item.word);
        return id && word ? [[id, word] as const] : [];
      }),
  );
}

/**
 * Lets the learner check a word-bank exercise whose book prints no key. The
 * lesson files keep `answer: null`; the suggested answers join only the copy
 * sent to the reader, marked `derived` so the screen can say where they are from.
 */
export function withSuggestedAnswers(lesson: LessonCorpus, key: AnswerKey): LessonCorpus {
  if (!key.size) return lesson;
  const sections = lesson.sections.map((section) => {
    if (section.type !== "exercise") return section;
    const exercises = records(section.content.exercises).map((exercise) => {
      const items = records(exercise.items);
      if (!records(exercise.word_bank).length || !items.length || exercise.answer_status === "provided") return exercise;
      const answers = items.map((item) => key.get(String(item.id)));
      if (answers.some((answer) => answer === undefined)) return exercise;
      return {
        ...exercise,
        scoring: { mode: "exact_items" },
        answer_provenance: "derived",
        items: items.map((item, index) => ({ ...item, answers: [answers[index]] })),
      };
    });
    return { ...section, content: { ...section.content, exercises } };
  });
  return { ...lesson, sections };
}
