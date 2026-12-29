/**
 * Searching the textbook. The server and the browser run this same code: the server
 * for a first search, the browser once it holds the documents, so both give the
 * same results. Nothing here may read files or browser storage.
 */
import { normalizePinyin, object, records, strings, text } from "./content";
import { lessonNumberOf, lessonRank, bookIdOf } from "./ids";
import { compactPinyin, compactPinyinQuery } from "./pinyin";
import { SEARCH_KINDS, type IndexKind, type SearchLanguage, type SearchScope } from "./search-options";
import { stableJson } from "./stable-json";

/** Search scopes: one index, or every index merged. */
export type IndexEntry = Record<string, unknown> & {
  id: string;
  lesson_number: number;
  section_id: string;
};
type SourceOccurrence = Pick<
  IndexEntry,
  "id" | "lesson_number" | "section_id"
> & {
  /** Lesson title from the source index, for readable occurrence labels. */
  lesson_title?: string;
};
export type VocabularySearchEntry = IndexEntry & {
  source_occurrences: SourceOccurrence[];
};

/** One searchable record: the entry as a result shows it, and search-only fields. */
export type SearchDocument = { entry: IndexEntry; extras: Record<string, unknown> };
export type SearchDocuments = Record<IndexKind, SearchDocument[]>;
/** One book's documents, as the browser receives them. */
export type BookDocuments = { bookId: string; documents: SearchDocuments };

export type SearchRequest = {
  scope: SearchScope;
  query: string;
  /** Search one lesson only. */
  lessonId?: string;
  limit?: number;
  language?: SearchLanguage;
  wholeWord?: boolean;
};

/** Matches the query only when it is not part of a longer letter or digit run. */
function wholeWordPattern(query: string) {
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "u");
}

function vocabularySearchKey(entry: IndexEntry) {
  return [
    "hanzi",
    "pinyin",
    "definitions",
    "part_of_speech",
    "measure_words",
  ]
    .map((field) =>
      Object.hasOwn(entry, field)
        ? `${field}:${stableJson(entry[field])}`
        : `${field}:<missing>`,
    )
    .join("|");
}

type SearchValue = { lower: string; pinyin?: string; compact?: string };
export type PreparedEntry = {
  entry: IndexEntry;
  values: Record<SearchLanguage, SearchValue[]>;
  groupKey: string;
};

export function compareEntries(a: IndexEntry, b: IndexEntry) {
  return a.lesson_number - b.lesson_number || a.id.localeCompare(b.id);
}

function groupVocabularyOccurrences(
  entries: PreparedEntry[],
  limit: number,
): VocabularySearchEntry[] {
  const grouped = new Map<string, VocabularySearchEntry>();
  for (const { entry, groupKey: key } of entries) {
    const occurrence: SourceOccurrence = {
      id: entry.id,
      lesson_number: entry.lesson_number,
      section_id: entry.section_id,
      lesson_title: text(entry.lesson_title) ?? undefined,
    };
    const existing = grouped.get(key);
    if (existing) {
      existing.source_occurrences.push(occurrence);
    } else {
      grouped.set(key, { ...entry, source_occurrences: [occurrence] });
    }
  }
  return [...grouped.values()].slice(0, limit);
}

const SEARCH_FIELDS: Record<IndexKind, Record<SearchLanguage, string[]>> = {
  vocabulary: {
    all: ["hanzi", "pinyin", "definitions", "alt_en"],
    hanzi: ["hanzi"],
    pinyin: ["pinyin"],
    english: ["definitions.en", "alt_en"],
  },
  grammar: {
    all: [
      "topic_zh",
      "topic_pinyin",
      "topic_en",
      "explanation_zh",
      "explanation_en",
      "examples.hanzi",
      "examples.pinyin",
      "examples.translation",
      "alt_en",
    ],
    hanzi: ["topic_zh", "explanation_zh", "examples.hanzi"],
    pinyin: ["topic_pinyin", "topic_en", "examples.pinyin"],
    english: ["topic_en", "explanation_en", "examples.translation", "alt_en"],
  },
  sentences: {
    all: ["hanzi", "speaker", "pinyin", "translation", "alt_en"],
    hanzi: ["hanzi", "speaker"],
    pinyin: ["pinyin"],
    english: ["translation", "alt_en"],
  },
};

export function prepareEntry(kind: IndexKind, { entry, extras }: SearchDocument): PreparedEntry {
  const source: IndexEntry = { ...entry, ...extras };
  const fields = new Map<string, { value: SearchValue; isPinyin: boolean }[]>();
  const values: PreparedEntry["values"] = {
    all: [],
    hanzi: [],
    pinyin: [],
    english: [],
  };
  for (const language of ["all", "hanzi", "pinyin", "english"] as const) {
    for (const field of SEARCH_FIELDS[kind][language]) {
      let prepared = fields.get(field);
      if (!prepared) {
        const sourceValues = field.startsWith("examples.")
          ? records(source.examples).map((example) =>
              text(example[field.slice("examples.".length)]),
            )
          : field === "definitions.en"
            ? [text(object(source.definitions).en)]
            : field === "definitions"
              ? Object.values(object(source.definitions)).map((value) => text(value))
              : field === "alt_en"
                ? strings(source.alt_en).map((value) => text(value))
                : [text(source[field])];
        prepared = [];
        for (const value of sourceValues) {
          if (value === undefined) continue;
          const isPinyin =
            field === "pinyin" ||
            field === "topic_pinyin" ||
            field === "examples.pinyin" ||
            (field === "topic_en" &&
              /[\u0300\u0301\u0304\u030c]/u.test(value.normalize("NFD")));
          prepared.push({
            value: {
              lower: value.toLocaleLowerCase(),
              pinyin: isPinyin ? normalizePinyin(value) : undefined,
              compact: isPinyin ? compactPinyin(value) : undefined,
            },
            isPinyin,
          });
        }
        fields.set(field, prepared);
      }
      for (const { value, isPinyin } of prepared)
        if (
          (language !== "pinyin" || isPinyin) &&
          (language !== "english" || !isPinyin)
        )
          values[language].push(value);
    }
  }
  return {
    entry,
    values,
    groupKey: kind === "vocabulary" ? vocabularySearchKey(entry) : "",
  };
}

/** The entries of one kind, sorted by lesson, that match the query. */
export function searchPrepared(
  prepared: readonly PreparedEntry[],
  kind: IndexKind,
  query: string,
  { lessonNumber, limit, language, wholeWord }: { lessonNumber?: number; limit: number; language: SearchLanguage; wholeWord: boolean },
): IndexEntry[] {
  const normalized = query.trim().normalize("NFC").toLocaleLowerCase();
  const normalizedPinyin = normalizePinyin(query.trim());
  const compactQuery = compactPinyinQuery(query);
  const whole = wholeWord && normalized.length > 0;
  const wholeLower = whole ? wholeWordPattern(normalized) : null;
  const wholePinyin = whole ? wholeWordPattern(normalizedPinyin) : null;
  const matches = prepared.filter(
    ({ entry, values }) =>
      (lessonNumber === undefined || entry.lesson_number === lessonNumber) &&
      values[language].some(
        (value) =>
          (value.lower.includes(normalized) &&
            (!wholeLower || wholeLower.test(value.lower))) ||
          (value.pinyin !== undefined &&
            value.pinyin.includes(normalizedPinyin) &&
            (!wholePinyin || wholePinyin.test(value.pinyin))) ||
          // Loose pinyin: tone digits, spaces and apostrophes do not matter.
          (!whole &&
            compactQuery !== undefined &&
            value.compact?.includes(compactQuery)),
      ),
  );
  return kind === "vocabulary"
    ? groupVocabularyOccurrences(matches, limit)
    : matches.slice(0, limit).map(({ entry }) => entry);
}

/** Takes from each list in turn until the limit, so no list crowds out the rest. */
export function interleave<T>(lists: readonly (readonly T[])[], limit: number): T[] {
  const merged: T[] = [];
  for (let position = 0; merged.length < limit; position++) {
    let added = false;
    for (const list of lists)
      if (position < list.length && merged.length < limit) {
        merged.push(list[position]);
        added = true;
      }
    if (!added) break;
  }
  return merged;
}

/** A search over every book: `find` searches one kind of one book. Results come in
 * book and lesson order; past the limit, each kind and book gets an equal share. */
export function searchBooks(
  bookIds: readonly string[],
  { scope, query, lessonId, limit = 30, language = "all", wholeWord = false }: SearchRequest,
  find: (bookId: string, kind: IndexKind, query: string, options: Parameters<typeof searchPrepared>[3]) => IndexEntry[],
): IndexEntry[] {
  const bounded = Math.min(50, Math.max(1, limit));
  const lessonNumber = lessonId === undefined ? undefined : (lessonNumberOf(lessonId) ?? undefined);
  const searched = lessonId === undefined ? bookIds : bookIds.filter((id) => lessonNumber && id === bookIdOf(lessonId));
  const kinds: readonly IndexKind[] = scope === "all" ? SEARCH_KINDS : [scope];
  const groups = kinds.flatMap((kind) =>
    searched.map((bookId) => {
      const entries = find(bookId, kind, query, { lessonNumber, limit: bounded, language, wholeWord });
      return scope === "all" ? entries.map((entry) => ({ ...entry, index_type: kind })) : entries;
    }),
  );
  return interleave(groups, bounded).sort((a, b) => lessonRank(a.id) - lessonRank(b.id) || a.id.localeCompare(b.id));
}
