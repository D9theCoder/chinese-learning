import type {
  ExerciseDefinition,
  ExerciseItem,
  PinyinMode,
} from "./types";

/** Bump when evaluation semantics change; stored attempts keep their version. */
export const EVALUATOR_VERSION = "v2";

export type ExerciseResponseMap = Record<string, string | string[]>;

export type ExerciseItemResult = {
  itemId: string;
  correct: boolean;
  earned: number;
  max: number;
  transcript?: string;
};

export type ExerciseScore = {
  score: number;
  earnedPoints: number;
  maxPoints: number;
  results: ExerciseItemResult[];
};

const TERMINAL_PUNCTUATION = /[.,!?;:。，！？；：、…]+$/u;
const TONE_MARKS: Record<string, number> = {
  "\u0304": 1,
  "\u0301": 2,
  "\u030C": 3,
  "\u0300": 4,
};

/** General free-text normalization. Never converts Hanzi variants. */
export function normalizeAnswer(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/\s+/gu, " ")
    .trim()
    .toLocaleLowerCase()
    .replace(TERMINAL_PUNCTUATION, "")
    .trim();
}

/**
 * Pinyin normalization: strips spaces and accepts either tone marks or
 * numeric tones. Strict mode keeps each tone attached to its vowel;
 * toneless mode compares base letters only (`ü` stays distinct from `u`).
 */
export function normalizePinyinAnswer(
  value: string,
  mode: PinyinMode,
): string {
  const normalized = value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/v/gu, "ü")
    .normalize("NFC");
  // Convert numeric syllables to marks before removing spacing. The final
  // vowel group belongs to the numbered syllable, including in joined input.
  const marks = ["", "\u0304", "\u0301", "\u030c", "\u0300"];
  const decomposed = normalized.replace(/([a-zü]+)([0-5])/gu, (token, letters: string, digit: string) => {
    const tone = Number(digit);
    if (tone === 0 || tone === 5) return letters;
    const vowelGroup = /[aeiouü]+(?=[^aeiouü]*$)/u.exec(letters);
    if (!vowelGroup) return token;
    const vowels = vowelGroup[0];
    const preferred = /[aeo]/u.exec(vowels);
    const position = vowelGroup.index + (preferred?.index ?? vowels.length - 1);
    return letters.slice(0, position + 1) + marks[tone] + letters.slice(position + 1);
  }).normalize("NFD");
  const base: string[] = [];
  const tones: string[] = [];
  let letterPosition = -1;
  for (const character of decomposed) {
    const mark = TONE_MARKS[character];
    if (mark !== undefined) {
      tones.push(`${letterPosition}:${mark}`);
      continue;
    }
    if (/\p{M}/u.test(character)) {
      // Keep the diaeresis so ü never collapses into u.
      if (character === "\u0308") base.push(character);
      continue;
    }
    if (/[\s'’·-]/u.test(character)) continue;
    base.push(character);
    letterPosition += 1;
  }
  const letters = base.join("").normalize("NFC");
  return mode === "strict" ? `${letters}|${tones.join(",")}` : letters;
}

function normalizedValue(value: string, pinyin: PinyinMode | null): string {
  return pinyin
    ? normalizePinyinAnswer(value, pinyin)
    : normalizeAnswer(value);
}

function matches(
  value: string,
  accepted: readonly string[],
  pinyin: PinyinMode | null,
): boolean {
  const normalized = normalizedValue(value, pinyin);
  return accepted.some(
    (answer) => normalizedValue(answer, pinyin) === normalized,
  );
}

/** Character-level Levenshtein similarity in the closed interval [0, 1]. */
export function transcriptSimilarity(
  transcript: string,
  accepted: readonly string[],
): number {
  const spoken = Array.from(normalizeAnswer(transcript));
  if (!spoken.length) return 0;
  let best = 0;
  for (const answer of accepted) {
    const expected = Array.from(normalizeAnswer(answer));
    if (!expected.length) continue;
    const distance = editDistance(spoken, expected);
    best = Math.max(best, 1 - distance / Math.max(spoken.length, expected.length));
  }
  return best;
}

function editDistance(a: readonly string[], b: readonly string[]): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let row = 1; row <= a.length; row++) {
    const current = [row];
    for (let column = 1; column <= b.length; column++) {
      current[column] = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + (a[row - 1] === b[column - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

function asString(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.filter(Boolean).join(" ");
  return "";
}

function asStrings(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string" && value.length) return [value];
  return [];
}

function exactResults(
  definition: ExerciseDefinition,
  responses: ExerciseResponseMap,
): ExerciseItemResult[] {
  const pinyin = definition.scoring?.pinyin ?? null;
  return definition.items
    .filter((item) => item.answers.length > 0)
    .map((item) => {
      const correct = matches(
        asString(responses[item.id]),
        item.answers,
        pinyin,
      );
      return {
        itemId: item.id,
        correct,
        earned: correct ? 1 : 0,
        max: 1,
      };
    });
}

function blankResults(
  definition: ExerciseDefinition,
  responses: ExerciseResponseMap,
): ExerciseItemResult[] {
  const pinyin = definition.scoring?.pinyin ?? null;
  const results: ExerciseItemResult[] = [];
  for (const item of definition.items) {
    if (!item.blanks.length) continue;
    const values = asStrings(responses[item.id]);
    let earned = 0;
    item.blanks.forEach((accepted, index) => {
      if (matches(values[index] ?? "", accepted, pinyin)) earned += 1;
    });
    results.push({
      itemId: item.id,
      correct: earned === item.blanks.length,
      earned,
      max: item.blanks.length,
    });
  }
  return results;
}

function orderMatches(item: ExerciseItem, order: readonly string[]): boolean {
  return item.answerOrders.some(
    (accepted) =>
      accepted.length === order.length &&
      accepted.every(
        (token, index) =>
          normalizeAnswer(token) === normalizeAnswer(order[index]),
      ),
  );
}

function orderingResults(
  definition: ExerciseDefinition,
  responses: ExerciseResponseMap,
): ExerciseItemResult[] {
  return definition.items
    .filter((item) => item.tokens.length > 1 && item.answerOrders.length)
    .map((item) => {
      const order = asStrings(responses[item.id]).map((value) =>
        /^[0-9]+$/u.test(value) ? (item.tokens[Number(value)] ?? "") : value,
      );
      const correct = orderMatches(item, order);
      return {
        itemId: item.id,
        correct,
        earned: correct ? 1 : 0,
        max: 1,
      };
    });
}

export function tableResponseKey(row: number, column: string): string {
  return `${row}::${column}`;
}

function tableResults(
  definition: ExerciseDefinition,
  responses: ExerciseResponseMap,
): ExerciseItemResult[] {
  const pinyin = definition.scoring?.pinyin ?? null;
  const results: ExerciseItemResult[] = [];
  for (const row of definition.rows) {
    for (const [column, accepted] of Object.entries(row.answers)) {
      const cell = row.values[column];
      if (cell === undefined || (cell ?? "").trim().length) continue;
      const key = tableResponseKey(row.index, column);
      const correct = matches(asString(responses[key]), accepted, pinyin);
      results.push({
        itemId: key,
        correct,
        earned: correct ? 1 : 0,
        max: 1,
      });
    }
  }
  return results;
}

function transcriptResults(
  definition: ExerciseDefinition,
  responses: ExerciseResponseMap,
): ExerciseItemResult[] {
  return definition.items
    .filter((item) => item.answers.length > 0)
    .map((item) => {
      const transcript = asString(responses[item.id]);
      const similarity = transcriptSimilarity(transcript, item.answers);
      return {
        itemId: item.id,
        correct: similarity >= 1,
        earned: similarity,
        max: 1,
        transcript,
      };
    });
}

export function calculateScore(
  earnedPoints: number,
  maxPoints: number,
): number {
  if (!(maxPoints > 0)) return 0;
  const earned = Math.max(0, Math.min(earnedPoints, maxPoints));
  if (earned <= 0) return 0;
  if (Math.abs(earned - maxPoints) < 1e-9) return 100;
  // A strict comparison that did not earn every point never reports 100.
  return Math.min(99, Math.round((100 * earned) / maxPoints));
}

/**
 * Pure, deterministic evaluation. Returns null when the exercise has no
 * supplied keys, so callers keep the ungraded fallback.
 */
export function scoreExercise(
  definition: ExerciseDefinition,
  responses: ExerciseResponseMap,
): ExerciseScore | null {
  const mode = definition.scoring?.mode;
  if (!mode || mode === "self_rated" || mode === "none") return null;
  let results: ExerciseItemResult[];
  switch (mode) {
    case "multi_blank":
      results = blankResults(definition, responses);
      break;
    case "ordering":
      results = orderingResults(definition, responses);
      break;
    case "table":
      results = tableResults(definition, responses);
      break;
    case "transcript_match":
      results = transcriptResults(definition, responses);
      break;
    case "matching":
    case "exact_items":
    default:
      results = exactResults(definition, responses);
      break;
  }
  if (!results.length) return null;
  const earnedPoints = results.reduce((total, result) => total + result.earned, 0);
  const maxPoints = results.reduce((total, result) => total + result.max, 0);
  return {
    score: calculateScore(earnedPoints, maxPoints),
    earnedPoints,
    maxPoints,
    results,
  };
}
