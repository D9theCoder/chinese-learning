import type { QuizBankChapter } from "./types";

/** Bank with prompts, English choices, explanations and translations replaced
 * from `{ "<question id>/<field>": text }`. Answers, indexes and IDs never change. */
export function applyBankOverlay(bank: QuizBankChapter, strings: Readonly<Record<string, string>>): QuizBankChapter {
  const pick = (key: string, fallback: string) => (Object.hasOwn(strings, key) ? strings[key] : fallback);
  return {
    ...bank,
    multiple_choice: bank.multiple_choice.map((q) => ({
      ...q,
      prompt: pick(`${q.id}/prompt`, q.prompt),
      explanation: q.explanation ? pick(`${q.id}/explanation`, q.explanation) : q.explanation,
      choices: q.choice_lang === "en" ? q.choices.map((c, i) => pick(`${q.id}/choices/${i}`, c)) : q.choices,
    })),
    fill_blank: bank.fill_blank.map((q) => ({
      ...q,
      translation: q.translation ? pick(`${q.id}/translation`, q.translation) : q.translation,
    })),
  };
}
