import { readFile, realpath } from "node:fs/promises";
import { dirname, resolve, relative, isAbsolute } from "node:path";
import { createHash } from "node:crypto";
import type { CorpusManifest } from "./manifest.generated";
import type { BookMetadata } from "./book.generated";
import type { LessonCorpus, Section } from "./lesson.generated";
import type { AppendixRecord } from "./appendix.generated";
import type { Language } from "@/lib/i18n";
import { getLessonTranslations } from "@/lib/learning/translations";
import { applyOverlay, overlayDictionary, type Overlay } from "./localize";
import { createValidator } from "./schema-validation";
import {
  characters,
  strings,
  findRecord,
  normalizePinyin,
  object,
  records,
  text,
} from "./content";
import {
  buildPinyinLexicon,
  compactPinyin,
  compactPinyinQuery,
  derivePinyin,
  type PinyinLexicon,
} from "./pinyin";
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

type SearchValue = { lower: string; pinyin?: string; compact?: string };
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

/** Caches a pending load per key, evicting failures so a repaired source can load. */
function memoize<K, V>(cache: Map<K, Promise<V>>, key: K, load: () => Promise<V>) {
  let pending = cache.get(key);
  if (!pending) {
    pending = load().catch((error: unknown) => {
      cache.delete(key);
      throw error;
    });
    cache.set(key, pending);
  }
  return pending;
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

function prepareEntry(
  kind: IndexKind,
  entry: IndexEntry,
  extras: Record<string, unknown> = {},
): PreparedEntry {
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
  const localizedLessons = new Map<string, Promise<LessonCorpus>>();
  const overlays = new Map<string, Promise<Overlay>>();
  /** Reviewed translations for one source file; a missing file falls back to English. */
  function overlayFor(file: string, locale: Language): Promise<Overlay> {
    if (locale === "en") return Promise.resolve({});
    const name = file.replace(/^.*\//u, "").replace(/\.json$/u, "");
    return memoize(overlays, `${locale}:${name}`, async () => {
      try {
        return object(await read(`${base}/i18n/${locale}/${name}.json`)).strings as Overlay ?? {};
      } catch (error) {
        // Only an absent overlay falls back to English; a corrupt one must surface.
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
        throw error;
      }
    });
  }
  const recordIds = new WeakMap<LessonCorpus, Map<string, Set<string>>>();
  async function getLesson(number: number, locale: Language = "en"): Promise<LessonCorpus | null> {
    const source = await getSourceLesson(number);
    if (!source || locale === "en") return source;
    const reference = book.lessons.find((lesson) => lesson.lesson_number === number)!;
    return memoize(localizedLessons, `${locale}:${number}`, async () =>
      freezeSource(applyOverlay(source, await overlayFor(reference.file, locale))),
    );
  }
  async function getSourceLesson(number: number): Promise<LessonCorpus | null> {
    const reference = book.lessons.find(
      (lesson) => lesson.lesson_number === number,
    );
    if (!reference) return null;
    return memoize(lessonCache, number, async () => {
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
    });
  }
  async function getAppendix(id: string, locale: Language = "en"): Promise<AppendixRecord | null> {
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
    return locale === "en"
      ? appendix
      : applyOverlay(appendix, await overlayFor(reference.file, locale));
  }
  async function listLessons(locale: Language = "en"): Promise<LessonSummary[]> {
    return Promise.all(
      book.lessons.map(async (reference) => {
        const lesson = await getLesson(reference.lesson_number, locale);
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
  /** The lesson a canonical record ID belongs to, or null for foreign IDs. */
  async function lessonForId(id: string, locale: Language = "en") {
    const match = /^dc2-ec1-l(\d{2})-[a-z0-9]+$/.exec(id);
    return match ? getLesson(Number(match[1]), locale) : null;
  }
  async function getSection(id: string, locale: Language = "en"): Promise<Section | null> {
    return (
      (await lessonForId(id, locale))?.sections.find(
        (section) => section.id === id,
      ) ?? null
    );
  }
  async function getItem(id: string, locale: Language = "en") {
    const lesson = await lessonForId(id, locale);
    return lesson ? findRecord(lesson, id) : null;
  }
  async function getExercise(id: string, locale: Language = "en") {
    const lesson = await lessonForId(id, locale);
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
          lesson_number: lesson.lesson_number,
        };
    }
    return null;
  }
  const rawIndexes = new Map<IndexKind, Promise<readonly IndexEntry[]>>();
  const indexCache = new Map<string, Promise<readonly IndexEntry[]>>();
  const preparedIndexes = new Map<string, Promise<PreparedEntry[]>>();
  const lessonTexts = new Map<string, Promise<LessonText>>();
  type LessonText = { dictionary: Map<string, string>; aids: Readonly<Record<string, string>> };
  function rawIndex(kind: IndexKind): Promise<readonly IndexEntry[]> {
    return memoize(rawIndexes, kind, async () =>
      freezeSource(
        records(object(await read(manifest.generated_indexes[kind])).entries).filter(
          (entry): entry is IndexEntry =>
            typeof entry.id === "string" &&
            typeof entry.lesson_number === "number" &&
            typeof entry.section_id === "string",
        ),
      ),
    );
  }
  /** English→translation pairs and learning aids for one lesson and language. */
  function lessonText(lessonNumber: number, locale: Language): Promise<LessonText> {
    return memoize(lessonTexts, `${locale}:${lessonNumber}`, async () => {
      const reference = book.lessons.find((lesson) => lesson.lesson_number === lessonNumber);
      const source = await getSourceLesson(lessonNumber);
      return {
        dictionary:
          reference && source
            ? overlayDictionary(source, await overlayFor(reference.file, locale))
            : new Map(),
        aids: getLessonTranslations(`${book.id}-l${String(lessonNumber).padStart(2, "0")}`, locale),
      };
    });
  }
  /** Index entries in the requested language. Missing sentence English is filled
   * from the authored learning aids so it is searchable too. */
  async function localizeEntry(
    kind: IndexKind,
    entry: IndexEntry,
    locale: Language,
    fillAids: boolean,
  ): Promise<IndexEntry> {
    const { dictionary, aids } = await lessonText(entry.lesson_number, locale);
    const tr = (value: unknown) => {
      const english = text(value);
      return english === undefined ? value : (dictionary.get(english) ?? english);
    };
    if (kind === "vocabulary") {
      const definitions = object(entry.definitions);
      return { ...entry, definitions: { ...definitions, en: tr(definitions.en) } };
    }
    if (kind === "grammar")
      return {
        ...entry,
        topic_en: tr(entry.topic_en),
        explanation_en: tr(entry.explanation_en),
        examples: records(entry.examples).map((example) => ({
          ...example,
          translation: tr(example.translation),
        })),
      };
    const hanzi = text(entry.hanzi);
    const aid = hanzi && fillAids
      ? (aids[hanzi] ?? aids[`${hanzi} ${text(entry.pinyin) ?? ""}`.trim()])
      : undefined;
    return { ...entry, translation: text(entry.translation) ? tr(entry.translation) : (aid ?? entry.translation) };
  }
  /** `fillAids: false` keeps only the source's own English, as quizzes require. */
  function index(
    kind: IndexKind,
    locale: Language = "en",
    fillAids = true,
  ): Promise<readonly IndexEntry[]> {
    if (locale === "en" && (kind !== "sentences" || !fillAids)) return rawIndex(kind);
    return memoize(indexCache, `${locale}:${kind}:${fillAids}`, async () =>
      freezeSource(
        await Promise.all(
          (await rawIndex(kind)).map((entry) => localizeEntry(kind, entry, locale, fillAids)),
        ),
      ),
    );
  }
  let lexicon: Promise<PinyinLexicon> | undefined;
  function pinyinLexicon() {
    return (lexicon ??= rawIndex("vocabulary").then((entries) => buildPinyinLexicon(entries)));
  }
  /** Extra search-only fields. Grammar topics are Chinese-only in the source, so
   * pinyin searches match a form derived from printed vocabulary pinyin; in a
   * translated language the original English stays searchable too. */
  async function searchExtras(
    kind: IndexKind,
    entry: IndexEntry,
    original: IndexEntry,
    locale: Language,
  ): Promise<Record<string, unknown>> {
    const extras: Record<string, unknown> = {};
    if (kind === "grammar") {
      const topic = text(entry.topic_zh);
      const topic_pinyin = topic ? derivePinyin(topic, await pinyinLexicon()) : undefined;
      if (topic_pinyin) extras.topic_pinyin = topic_pinyin;
    }
    if (locale !== "en") {
      const alt = kind === "vocabulary"
        ? [object(original.definitions).en]
        : kind === "grammar"
          ? [original.topic_en, original.explanation_en, ...records(original.examples).map((e) => e.translation)]
          : [original.translation];
      extras.alt_en = alt.filter((value) => typeof value === "string");
    }
    return extras;
  }
  function searchIndex(kind: IndexKind, locale: Language = "en") {
    return memoize(preparedIndexes, `${locale}:${kind}`, async () => {
      const originals = await index(kind, "en");
      const localized = await index(kind, locale);
      return (
        await Promise.all(
          localized.map(async (entry, position) =>
            prepareEntry(kind, entry, await searchExtras(kind, entry, originals[position], locale)),
          ),
        )
      ).sort((a, b) => compareEntries(a.entry, b.entry));
    });
  }
  function sectionRecordIds(lesson: LessonCorpus) {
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
    return sections;
  }
  async function searchKind(
    kind: IndexKind,
    query: string,
    lessonNumber: number | undefined,
    limit: number,
    language: SearchLanguage,
    wholeWord: boolean,
    locale: Language,
  ) {
    const normalized = query.trim().normalize("NFC").toLocaleLowerCase();
    const normalizedPinyin = normalizePinyin(query.trim());
    const compactQuery = compactPinyinQuery(query);
    const whole = wholeWord && normalized.length > 0;
    const wholeLower = whole ? wholeWordPattern(normalized) : null;
    const wholePinyin = whole ? wholeWordPattern(normalizedPinyin) : null;
    const matches = (await searchIndex(kind, locale)).filter(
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
    // A search result must resolve to its canonical record and section.
    const checked = await Promise.all(
      matches.map(async (prepared) => {
        const { entry } = prepared;
        const lesson = await getLesson(entry.lesson_number);
        return lesson &&
          sectionRecordIds(lesson).get(entry.section_id)?.has(entry.id)
          ? prepared
          : null;
      }),
    );
    const canonicalMatches = checked.filter(
      (entry): entry is PreparedEntry => entry !== null,
    );
    return kind === "vocabulary"
      ? groupVocabularyOccurrences(canonicalMatches, limit)
      : canonicalMatches.slice(0, limit).map(({ entry }) => entry);
  }
  async function search(
    scope: SearchScope,
    query: string,
    lessonNumber?: number,
    limit = 30,
    language: SearchLanguage = "all",
    wholeWord = false,
    locale: Language = "en",
  ) {
    const bounded = Math.min(50, Math.max(1, limit));
    const searchIn = (kind: IndexKind) =>
      searchKind(kind, query, lessonNumber, bounded, language, wholeWord, locale);
    if (scope !== "all") return searchIn(scope);
    const groups = await Promise.all(
      SEARCH_KINDS.map(async (kind) => [kind, await searchIn(kind)] as const),
    );
    // Tag each merged entry with its index so the reader can present it.
    // Interleave the indexes so one kind or early lessons cannot crowd out the rest.
    const merged: ((typeof groups)[number][1][number] & { index_type: IndexKind })[] = [];
    for (let position = 0; merged.length < bounded; position++) {
      let added = false;
      for (const [kind, entries] of groups)
        if (position < entries.length && merged.length < bounded) {
          merged.push({ ...entries[position], index_type: kind });
          added = true;
        }
      if (!added) break;
    }
    return merged.sort(compareEntries);
  }
  /**
   * Every practice character in the vocabulary index, in lesson order, with
   * the first source entry plus every vocabulary occurrence. Search results are paged, so this
   * is the only complete character inventory the writing surface can use.
   */
  async function listCharacters(locale: Language = "en") {
    type CharacterEntry = {
      character: string;
      id: string;
      hanzi: string;
      pinyin?: string;
      sources: CharacterSource[];
    };
    const byCharacter = new Map<string, CharacterEntry>();
    const entries = (await index("vocabulary", locale)).toSorted(compareEntries);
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
    listCharacters,
    envelope,
    /** Pinyin of Chinese text from printed vocabulary pinyin, if any resolves. */
    derivedPinyin: async (chinese: string) => derivePinyin(chinese, await pinyinLexicon()),
  };
}
