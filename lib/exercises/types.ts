import {
  object,
  records,
  strings,
  text,
  type SourceObject,
} from "@/lib/corpus/content";

const SCORING_MODES = [
  "exact_items",
  "multi_blank",
  "matching",
  "ordering",
  "table",
  "self_rated",
  "none",
] as const;
type ExerciseScoringMode = (typeof SCORING_MODES)[number];

export type PinyinMode = "strict" | "toneless";
type AnswerProvenance = "source" | "owner_authored" | "derived";

type ExerciseScoring = {
  mode: ExerciseScoringMode;
  pinyin?: PinyinMode;
};

export type ExerciseItem = {
  id: string;
  number?: number;
  promptZh?: string;
  promptEn?: string;
  promptPinyin?: string;
  /** Accepted strings for one blank, cell, or pair. */
  answers: string[];
  /** Accepted alternatives per blank for multi-blank items. */
  blanks: string[][];
  /** Accepted token orders for rearrangement items. */
  answerOrders: string[][];
  /** Tokens shown to the learner for rearrangement items. */
  tokens: string[];
  explanationEn?: string;
};

type TableColumn = { key: string; label: string };
type TableRow = {
  index: number;
  values: Record<string, string | null>;
  answers: Record<string, string[]>;
};

export type ExerciseDefinition = {
  id: string;
  exerciseType: string;
  options: string[];
  items: ExerciseItem[];
  columns: TableColumn[];
  rows: TableRow[];
  scoring: ExerciseScoring | null;
  answerProvenance?: AnswerProvenance;
  /** True only when the record supplies keys the client can evaluate. */
  scorable: boolean;
};

const PROVENANCE: readonly AnswerProvenance[] = [
  "source",
  "owner_authored",
  "derived",
];
/** Row fields that describe the row rather than a table cell. */
const ROW_BOOKKEEPING = new Set([
  "answers",
  "id",
  "number",
  "index",
  "row",
  "label",
]);
/** Fields that must never reach SourceContent: keys stay hidden until checked. */
const KEY_FIELDS = [
  "answers",
  "blanks",
  "answer_orders",
  "scoring",
  "answer_provenance",
  "answer",
  "explanation_en",
] as const;

function mode(value: unknown): ExerciseScoringMode | null {
  return typeof value === "string" &&
    (SCORING_MODES as readonly string[]).includes(value)
    ? (value as ExerciseScoringMode)
    : null;
}

function provenance(value: unknown): AnswerProvenance | undefined {
  return typeof value === "string" &&
    (PROVENANCE as readonly string[]).includes(value)
    ? (value as AnswerProvenance)
    : undefined;
}

function nestedStrings(value: unknown): string[][] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => strings(entry))
    .filter((entry) => entry.length > 0);
}

function rowAnswers(row: SourceObject): Record<string, string[]> {
  const source = object(row.answers);
  const answers: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(source)) {
    const accepted = strings(value);
    if (accepted.length) answers[key] = accepted;
  }
  return answers;
}

function columnKey(label: string, rowKeys: string[], index: number): string {
  const words = label
    .toLowerCase()
    .split(/[^a-z0-9]+/u)
    .filter(Boolean);
  const match = rowKeys.find((key) => words.includes(key.toLowerCase()));
  return match ?? rowKeys[index] ?? label;
}

function readColumns(record: SourceObject, rows: TableRow[]): TableColumn[] {
  const keys = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row.values))
      if (!ROW_BOOKKEEPING.has(key)) keys.add(key);
  }
  const rowKeys = [...keys];
  const labels = strings(record.table_columns);
  if (!labels.length) return rowKeys.map((key) => ({ key, label: key }));
  return labels.map((label, index) => ({
    key: columnKey(label, rowKeys, index),
    label,
  }));
}

function readRows(record: SourceObject): TableRow[] {
  return records(record.rows).map((row, index) => {
    const values: Record<string, string | null> = {};
    for (const [key, value] of Object.entries(row)) {
      if (ROW_BOOKKEEPING.has(key)) continue;
      values[key] =
        typeof value === "string" || value === null ? value : null;
    }
    return { index, values, answers: rowAnswers(row) };
  });
}

function itemId(record: SourceObject, exerciseId: string, index: number) {
  const id = text(record.id);
  if (id) return id;
  const number = typeof record.number === "number" ? record.number : index + 1;
  return `${exerciseId}-i${String(number).padStart(2, "0")}`;
}

function readItems(record: SourceObject, exerciseId: string): ExerciseItem[] {
  return records(record.items).map((item, index) => ({
    id: itemId(item, exerciseId, index),
    number:
      typeof item.number === "number"
        ? item.number
        : Number.isInteger(Number(item.number))
          ? Number(item.number)
          : index + 1,
    promptZh: text(item.prompt_zh),
    promptEn: text(item.prompt_en),
    promptPinyin: text(item.prompt_pinyin),
    answers: strings(item.answers).length
      ? strings(item.answers)
      : text(item.answer)
        ? [text(item.answer)!]
        : [],
    blanks: nestedStrings(item.blanks),
    answerOrders: nestedStrings(item.answer_orders),
    tokens: strings(item.tokens),
    explanationEn: text(item.explanation_en),
  }));
}

function hasRowKeys(rows: TableRow[]): boolean {
  return rows.some((row) =>
    Object.keys(row.answers).some((key) => key in row.values),
  );
}

function hasItemKeys(items: ExerciseItem[]): boolean {
  return items.some(
    (item) =>
      item.answers.length > 0 ||
      item.blanks.length > 0 ||
      item.answerOrders.length > 0,
  );
}

function inferMode(
  exerciseType: string,
  record: SourceObject,
  items: ExerciseItem[],
  rows: TableRow[],
): ExerciseScoringMode {
  if (hasRowKeys(rows) || exerciseType === "table_completion") return "table";
  if (exerciseType === "sentence_rearrangement") return "ordering";
  if (exerciseType === "matching") return "matching";
  // Speaking prompts are no longer recorded; they are answered in writing and self-rated.
  if (exerciseType === "speaking") return "self_rated";
  if (exerciseType === "writing" || exerciseType === "other")
    return "self_rated";
  if (
    hasItemKeys(items) &&
    items.some((item) => item.blanks.length > 0)
  )
    return "multi_blank";
  if (hasItemKeys(items)) return "exact_items";
  if (object(record.scoring).mode === "none") return "none";
  return "none";
}

function unitsAvailable(
  scoring: ExerciseScoring,
  items: ExerciseItem[],
  rows: TableRow[],
): boolean {
  switch (scoring.mode) {
    case "table":
      return hasRowKeys(rows);
    case "ordering":
      return items.some(
        (item) => item.tokens.length > 1 && item.answerOrders.length > 0,
      );
    case "multi_blank":
      return items.some((item) => item.blanks.length > 0);
    case "matching":
    case "exact_items":
      return items.some((item) => item.answers.length > 0);
    default:
      return false;
  }
}

export function readExercise(record: SourceObject): ExerciseDefinition {
  const id = text(record.id) ?? "";
  const exerciseType = text(record.exercise_type) ?? "other";
  const items = readItems(record, id);
  const rows = readRows(record);
  const explicit = object(record.scoring);
  const explicitMode = mode(explicit.mode);
  const inferred = inferMode(exerciseType, record, items, rows);
  const selected = explicitMode ?? inferred;
  const scoring: ExerciseScoring = {
    mode: selected,
    pinyin:
      explicit.pinyin === "strict" || explicit.pinyin === "toneless"
        ? explicit.pinyin
        : undefined,
  };
  const options = new Set(strings(record.options));
  for (const word of records(record.word_bank)) {
    const hanzi = text(word.hanzi);
    if (hanzi) options.add(hanzi);
  }
  if (selected === "matching") {
    for (const item of items) for (const answer of item.answers) options.add(answer);
  }
  return {
    id,
    exerciseType,
    options: [...options],
    items,
    columns: readColumns(record, rows),
    rows,
    scoring,
    answerProvenance: provenance(record.answer_provenance),
    scorable:
      unitsAvailable(scoring, items, rows) &&
      scoring.mode !== "self_rated" &&
      scoring.mode !== "none",
  };
}

/** Exercise text plus controls, with keys and explanations removed. */
export function displayExercise(
  record: SourceObject,
  definition: ExerciseDefinition,
): SourceObject {
  const copy = structuredClone(record);
  const strip = (value: unknown, scorable: boolean): void => {
    if (Array.isArray(value)) {
      for (const entry of value) strip(entry, scorable);
      return;
    }
    if (value === null || typeof value !== "object") return;
    const target = value as SourceObject;
    for (const key of KEY_FIELDS) delete target[key];
    for (const child of Object.values(target)) strip(child, scorable);
  };
  strip(copy, definition.scorable);
  delete copy.exercise_type;
  if (definition.scorable) {
    // The runner owns these controls so prompts are not printed twice.
    for (const key of ["items", "options", "word_bank", "rows", "table_columns"])
      delete copy[key];
  }
  return copy;
}
