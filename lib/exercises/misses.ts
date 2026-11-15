import { tableResponseKey, type ExerciseScore } from "./scoring";
import type { ExerciseDefinition } from "./types";

const hanzi = /\p{Script=Han}/u;

/** The source answers of the prompts a scored attempt got wrong, limited to
 * answers written in Hanzi. Review uses them to find the lesson's own words
 * the learner needs again; nothing here is a review rating. */
export function missedAnswerTexts(definition: ExerciseDefinition, score: ExerciseScore): string[] {
  const missed = new Set(score.results.filter((result) => !result.correct).map((result) => result.itemId));
  if (!missed.size) return [];
  const texts: string[] = [];
  for (const item of definition.items ?? []) {
    if (!missed.has(item.id)) continue;
    texts.push(...item.answers, ...item.blanks.flat(), ...item.answerOrders.map((order) => order.join("")));
  }
  for (const row of definition.rows ?? []) {
    for (const [column, accepted] of Object.entries(row.answers)) {
      if (missed.has(tableResponseKey(row.index, column))) texts.push(...accepted);
    }
  }
  return [...new Set(texts.filter((text) => hanzi.test(text)))];
}
