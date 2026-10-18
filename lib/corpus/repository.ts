import { readFile, realpath } from "node:fs/promises";
import { dirname, resolve, relative, isAbsolute } from "node:path";
import { createHash } from "node:crypto";
import type { CorpusManifest } from "./manifest.generated";
import type { BookMetadata } from "./book.generated";
import type { LessonCorpus, Section } from "./lesson.generated";
import type { AppendixRecord } from "./appendix.generated";
import { createValidator } from "./schema-validation";
import {
  characters,
  findRecord,
  normalizePinyin,
  object,
  records,
  text,
} from "./content";
import { SUPPORTED_SCHEMA_VERSION } from "./version.generated";
import type { CharacterSource } from "@/lib/writing/character-options";

export type LessonSummary = Pick<
  LessonCorpus,
  "id" | "lesson_number" | "title" | "source" | "extraction"
> & {
  sectionCount: number;
  vocabularyCount: number;
  verificationStatuses: string[];
};
export const SEARCH_KINDS = ["vocabulary", "grammar", "sentences"] as const;
export type IndexKind = (typeof SEARCH_KINDS)[number];
/** Search scopes: one index, or every index merged. */
export type SearchScope = IndexKind | "all";
export type SearchLanguage = "hanzi" | "pinyin" | "english" | "all";
export type IndexEntry = Record<string, unknown> & {
  id: string;
  lesson_number: number;
  section_id: string;
};
export type SourceOccurrence = Pick<
  IndexEntry,
  "id" | "lesson_number" | "section_id"
> & {
  /** Lesson title from the source index, for readable occurrence labels. */
  lesson_title?: string;
};
export type VocabularySearchEntry = IndexEntry & {
  source_occurrences: SourceOccurrence[];
};

function stableJson(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object")
    return JSON.stringify(value) ?? String(value);
  if (Array.isArray(value))
    return `[${value.map((item) => stableJson(item)).join(",")}]`;
  return `{${Object.entries(value)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`)
    .join(",")}}`;
}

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

type SearchValue = { lower: string; pinyin?: string };
type PreparedEntry = {
  entry: IndexEntry;
  values: Record<SearchLanguage, SearchValue[]>;
  groupKey: string;
};

function compareEntries(a: IndexEntry, b: IndexEntry) {
  return a.lesson_number - b.lesson_number || a.id.localeCompare(b.id);
}

// Repository instances own immutable source snapshots, never learner state.
function freezeSource<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freezeSource(child);
    Object.freeze(value);
  }
  return value;
}

function collectRecordIds(value: unknown, ids: Set<string>) {
  if (value === null || typeof value !== "object") return;
  const record = object(value);
  if (typeof record.id === "string") ids.add(record.id);
  for (const child of Object.values(value)) collectRecordIds(child, ids);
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
    all: ["hanzi", "pinyin", "definitions"],
    hanzi: ["hanzi"],
    pinyin: ["pinyin"],
    english: ["definitions.en"],
  },
  grammar: {
    all: [
      "topic_zh",
      "topic_en",
      "explanation_zh",
      "explanation_en",
      "examples.hanzi",
      "examples.pinyin",
      "examples.translation",
    ],
    hanzi: ["topic_zh", "explanation_zh", "examples.hanzi"],
    pinyin: ["topic_en", "examples.pinyin"],
    english: ["topic_en", "explanation_en", "examples.translation"],
  },
  sentences: {
    all: ["hanzi", "speaker", "pinyin", "translation"],
    hanzi: ["hanzi", "speaker"],
    pinyin: ["pinyin"],
    english: ["translation"],
  },
};

function prepareEntry(kind: IndexKind, entry: IndexEntry): PreparedEntry {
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
          ? records(entry.examples).map((example) =>
              text(example[field.slice("examples.".length)]),
            )
          : field === "definitions.en"
            ? [text(object(entry.definitions).en)]
            : field === "definitions"
              ? Object.values(object(entry.definitions)).map((value) => text(value))
              : [text(entry[field])];
        prepared = [];
        for (const value of sourceValues) {
          if (value === undefined) continue;
          const isPinyin =
            field === "pinyin" ||
            field === "examples.pinyin" ||
            (field === "topic_en" &&
              /[\u0300\u0301\u0304\u030c]/u.test(value.normalize("NFD")));
          prepared.push({
            value: {
              lower: value.toLocaleLowerCase(),
              pinyin: isPinyin ? normalizePinyin(value) : undefined,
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

export async function createRepository(
  rootPath: string,
  sourceRevision?: string,
  bookId = "dc2-ec1",
) {
  const root = await realpath(rootPath);
  async function safePath(path: string) {
    if (isAbsolute(path)) throw new Error("Corpus paths must be relative");
    const resolved = await realpath(resolve(root, path));
    const rel = relative(root, resolved);
    if (rel.startsWith("..") || isAbsolute(rel))
      throw new Error("Corpus path is outside its root");
    return resolved;
  }
  async function read(path: string): Promise<unknown> {
    return JSON.parse(await readFile(await safePath(path), "utf8"));
  }
  const names = ["manifest", "book", "lesson", "appendix", "common"];
  const schemas = Object.fromEntries(
    await Promise.all(
      names.map(async (name) => [
        name,
        object(await read(`schemas/${name}.schema.json`)),
      ]),
    ),
  );
  const validate = createValidator(schemas);
  const manifest = freezeSource(
    validate<CorpusManifest>(
      "manifest",
      await read("manifest.json"),
      "manifest.json",
    ),
  );
  const bookRef = manifest.books.find((book) => book.id === bookId);
  if (manifest.schema_version !== SUPPORTED_SCHEMA_VERSION)
    throw new Error(
      "This corpus schema version is unsupported. Review and regenerate application types before upgrading.",
    );
  if (!bookRef) throw new Error("The requested book is not mounted");
  const book = freezeSource(
    validate<BookMetadata>(
      "book",
      await read(bookRef.path),
      bookRef.path,
    ),
  );
  const base = dirname(bookRef.path);
  if (book.id !== bookRef.id) throw new Error("Book identity does not match its manifest");
  if (book.schema_version !== manifest.schema_version)
    throw new Error("Book schema version does not match its manifest");
  const lessonCache = new Map<number, Promise<LessonCorpus>>();
  const recordIds = new WeakMap<LessonCorpus, Map<string, Set<string>>>();
  async function getLesson(number: number): Promise<LessonCorpus | null> {
    const cached = lessonCache.get(number);
    if (cached) return cached;
    const reference = book.lessons.find(
      (lesson) => lesson.lesson_number === number,
    );
    if (!reference) return null;
    const pending = (async () => {
      const path = `${base}/${reference.file}`;
      const lesson = validate<LessonCorpus>("lesson", await read(path), path);
      if (
        lesson.id !== reference.id ||
        lesson.lesson_number !== number ||
        lesson.book_id !== book.id ||
        lesson.schema_version !== manifest.schema_version
      )
        throw new Error("Lesson identity does not match book metadata");
      return freezeSource(lesson);
    })().catch((error: unknown) => {
      lessonCache.delete(number);
      throw error;
    });
    lessonCache.set(number, pending);
    return pending;
  }
  async function getAppendix(id: string): Promise<AppendixRecord | null> {
    const reference = book.appendices.find((appendix) => appendix.id === id);
    if (!reference) return null;
    const path = `${base}/${reference.file}`;
    const appendix = validate<AppendixRecord>(
      "appendix",
      await read(path),
      path,
    );
    if (
      appendix.id !== reference.id ||
      appendix.book_id !== book.id ||
      appendix.schema_version !== manifest.schema_version
    )
      throw new Error("Appendix identity does not match book metadata");
    return appendix;
  }
  async function listLessons(): Promise<LessonSummary[]> {
    return Promise.all(
      book.lessons.map(async (reference) => {
        const lesson = await getLesson(reference.lesson_number);
        if (!lesson) throw new Error("Missing catalog lesson");
        return {
          id: lesson.id,
          lesson_number: lesson.lesson_number,
          title: lesson.title,
          source: lesson.source,
          extraction: lesson.extraction,
          sectionCount: lesson.sections.length,
          vocabularyCount: lesson.sections.reduce(
            (count, section) =>
              count +
              (section.type === "vocabulary"
                ? records(section.content.entries).length
                : 0),
            0,
          ),
          verificationStatuses: [
            ...new Set(
              lesson.sections.map((section) => section.verification.status),
            ),
          ],
        };
      }),
    );
  }
  function numberFromId(id: string) {
    const match = /^dc2-ec1-l(\d{2})-[a-z0-9]+$/.exec(id);
    return match ? Number(match[1]) : null;
  }
  async function getSection(id: string): Promise<Section | null> {
    const number = numberFromId(id);
    if (number === null) return null;
    return (
      (await getLesson(number))?.sections.find(
        (section) => section.id === id,
      ) ?? null
    );
  }
  async function getItem(id: string) {
    const number = numberFromId(id);
    if (number === null) return null;
    const lesson = await getLesson(number);
    return lesson ? findRecord(lesson, id) : null;
  }
  async function getExercise(id: string) {
    const number = numberFromId(id);
    if (number === null) return null;
    const lesson = await getLesson(number);
    if (!lesson) return null;
    for (const section of lesson.sections) {
      if (section.type !== "exercise" && section.type !== "phonetics") continue;
      const exercise = records(section.content.exercises).find(
        (item) => item.id === id,
      );
      if (exercise)
        return {
          exercise,
          section_id: section.id,
          lesson_id: lesson.id,
          lesson_number: number,
        };
    }
    return null;
  }
  const indexCache = new Map<IndexKind, Promise<readonly IndexEntry[]>>();
  const preparedIndexes = new Map<IndexKind, Promise<PreparedEntry[]>>();
  async function index(kind: IndexKind): Promise<readonly IndexEntry[]> {
    let pending = indexCache.get(kind);
    if (!pending) {
      pending = read(manifest.generated_indexes[kind])
        .then((data) =>
          freezeSource(
            records(object(data).entries).filter(
              (entry): entry is IndexEntry =>
                typeof entry.id === "string" &&
                typeof entry.lesson_number === "number" &&
                typeof entry.section_id === "string",
            ),
          ),
        )
        .catch((error: unknown) => {
          indexCache.delete(kind);
          throw error;
        });
      indexCache.set(kind, pending);
    }
    return pending;
  }
  async function searchIndex(kind: IndexKind) {
    let pending = preparedIndexes.get(kind);
    if (!pending) {
      pending = index(kind)
        .then((entries) =>
          entries
            .map((entry) => prepareEntry(kind, entry))
            .sort((a, b) => compareEntries(a.entry, b.entry)),
        )
        .catch((error: unknown) => {
          preparedIndexes.delete(kind);
          throw error;
        });
      preparedIndexes.set(kind, pending);
    }
    return pending;
  }
  async function searchKind(
    kind: IndexKind,
    query: string,
    lessonNumber: number | undefined,
    limit: number,
    language: SearchLanguage,
    wholeWord: boolean,
  ) {
    const normalized = query.normalize("NFC").toLocaleLowerCase();
    const normalizedPinyin = normalizePinyin(query);
    const whole = wholeWord && normalized.length > 0;
    const wholeLower = whole ? wholeWordPattern(normalized) : null;
    const wholePinyin = whole ? wholeWordPattern(normalizedPinyin) : null;
    const matches = (await searchIndex(kind)).filter(
      ({ entry, values }) =>
        (lessonNumber === undefined || entry.lesson_number === lessonNumber) &&
        values[language].some(
          (value) =>
            (value.lower.includes(normalized) &&
              (!wholeLower || wholeLower.test(value.lower))) ||
            (value.pinyin !== undefined &&
              value.pinyin.includes(normalizedPinyin) &&
              (!wholePinyin || wholePinyin.test(value.pinyin))),
        ),
    );
    const boundedLimit = Math.min(50, Math.max(1, limit));
    // Vocabulary search groups all matching source occurrences before paging.
    // Other indexes retain their existing per-kind limit behavior.
    const results =
      kind === "vocabulary" ? matches : matches.slice(0, boundedLimit);
    // A search result must resolve to its canonical record and section.
    const checked = await Promise.all(
      results.map(async (prepared) => {
        const { entry } = prepared;
        const lesson = await getLesson(entry.lesson_number);
        if (!lesson) return null;
        let sections = recordIds.get(lesson);
        if (!sections) {
          sections = new Map();
          for (const section of lesson.sections) {
            if (sections.has(section.id)) continue;
            const ids = new Set<string>();
            collectRecordIds(section.content, ids);
            sections.set(section.id, ids);
          }
          recordIds.set(lesson, sections);
        }
        return sections.get(entry.section_id)?.has(entry.id) ? prepared : null;
      }),
    );
    const canonicalMatches = checked.filter(
      (entry): entry is PreparedEntry => entry !== null,
    );
    return kind === "vocabulary"
      ? groupVocabularyOccurrences(canonicalMatches, boundedLimit)
      : canonicalMatches.map(({ entry }) => entry);
  }
  async function search(
    scope: SearchScope,
    query: string,
    lessonNumber?: number,
    limit = 30,
    language: SearchLanguage = "all",
    wholeWord = false,
  ) {
    const bounded = Math.min(50, Math.max(1, limit));
    if (scope !== "all")
      return searchKind(
        scope,
        query,
        lessonNumber,
        bounded,
        language,
        wholeWord,
      );
    const groups = await Promise.all(
      SEARCH_KINDS.map(
        async (kind) =>
          [
            kind,
            await searchKind(
              kind,
              query,
              lessonNumber,
              bounded,
              language,
              wholeWord,
            ),
          ] as const,
      ),
    );
    // Tag each merged entry with its index so the reader can present it.
    return groups
      .flatMap(([kind, entries]) =>
        entries.map((entry) => ({ ...entry, index_type: kind })),
      )
      .sort(compareEntries)
      .slice(0, bounded);
  }
  async function lookupVocabulary(hanzi: string, number?: number) {
    return (await index("vocabulary")).filter(
      (entry) =>
        entry.hanzi === hanzi &&
        (number === undefined || entry.lesson_number === number),
    );
  }
  /**
   * Every practice character in the vocabulary index, in lesson order, with
   * the first source entry plus every vocabulary occurrence. Search results are paged, so this
   * is the only complete character inventory the writing surface can use.
   */
  async function listCharacters() {
    type CharacterEntry = {
      character: string;
      id: string;
      hanzi: string;
      pinyin?: string;
      sources: CharacterSource[];
    };
    const byCharacter = new Map<string, CharacterEntry>();
    const entries = (await index("vocabulary")).toSorted(compareEntries);
    for (const entry of entries) {
      const hanzi = text(entry.hanzi);
      if (!hanzi) continue;
      const source: CharacterSource = {
        id: entry.id,
        hanzi,
        pinyin: text(entry.pinyin),
        english: text(object(entry.definitions).en),
        lesson_number: entry.lesson_number,
      };
      for (const character of characters(hanzi)) {
        const existing = byCharacter.get(character);
        if (existing) {
          existing.sources.push(source);
          continue;
        }
        byCharacter.set(character, {
          character,
          id: entry.id,
          hanzi,
          pinyin: text(entry.pinyin),
          sources: [source],
        });
      }
    }
    return [...byCharacter.values()];
  }
  async function envelope<T>(data: T, coverage: Record<string, unknown>) {
    const contentHash = createHash("sha256")
      .update(JSON.stringify(data))
      .digest("hex");
    return {
      schema_version: manifest.schema_version,
      corpus_revision: sourceRevision ?? contentHash,
      content_sha256: contentHash,
      data,
      coverage,
    };
  }
  return {
    book,
    manifest,
    getLesson,
    getAppendix,
    getSection,
    getItem,
    getExercise,
    listLessons,
    index,
    search,
    lookupVocabulary,
    listCharacters,
    searchGrammar: (query: string) => search("grammar", query),
    searchSentences: (query: string) => search("sentences", query),
    envelope,
  };
}
