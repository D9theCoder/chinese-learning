import { SEARCH_KINDS, type IndexKind, type SearchLanguage, type SearchScope } from "./search-options";
import { withoutHiddenContent } from "@/lib/lessons/hidden-sections";
import { readFile, realpath } from "node:fs/promises";
import { dirname } from "node:path";
import { createHash } from "node:crypto";
import type { CorpusManifest } from "./manifest.generated";
import type { BookMetadata } from "./book.generated";
import type { LessonCorpus } from "./lesson.generated";
import type { AppendixRecord } from "./appendix.generated";
import type { Language } from "@/lib/i18n";
import { getLessonTranslations } from "@/lib/learning/translations";
import { applyOverlay, type Overlay } from "./localize";
import { createValidator } from "./schema-validation";
import {
  characters,
  object,
  records,
  text,
  type SourceObject,
} from "./content";
import {
  buildPinyinLexicon,
  derivePinyin,
  type PinyinLexicon,
} from "./pinyin";
import { SUPPORTED_SCHEMA_VERSION } from "./version.generated";
import { bookIdOf, lessonBookId, lessonNumberOf } from "./ids";
import { readAnswerKey, type AnswerKey } from "@/lib/exercises/answer-key";
import { memoize, resolveInsideRoot } from "./helpers";
import { compareEntries, interleave, prepareEntry, searchPrepared, type IndexEntry, type PreparedEntry, type SearchDocument } from "./search-index";

/** A lesson entry that teaches a character, as Writing lists it. */
export type CharacterSource = {
  id: string;
  hanzi: string;
  pinyin?: string;
  english?: string;
  lesson_number: number;
};

type CharacterEntry = {
  character: string;
  id: string;
  hanzi: string;
  pinyin?: string;
  sources: CharacterSource[];
};

export type LessonSummary = Pick<
  LessonCorpus,
  "id" | "lesson_number" | "title" | "source" | "extraction"
> & {
  sectionCount: number;
  vocabularyCount: number;
  verificationStatuses: string[];
};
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

function indexRecords(value: unknown, items: Map<string, SourceObject>) {
  if (value === null || typeof value !== "object") return;
  const record = object(value);
  if (typeof record.id === "string" && !items.has(record.id)) items.set(record.id, record);
  for (const child of Object.values(value)) indexRecords(child, items);
}

export async function createRepository(
  rootPath: string,
  sourceRevision?: string,
  bookId: string = lessonBookId,
) {
  const root = await realpath(rootPath);
  async function safePath(path: string) {
    return resolveInsideRoot(root, path, "Corpus path is outside its root");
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
  const itemsById = new WeakMap<LessonCorpus, Map<string, SourceObject>>();
  /** Every record of a frozen lesson by ID; the first in source order wins, as in `findRecord`. */
  function recordsOf(lesson: LessonCorpus) {
    let items = itemsById.get(lesson);
    if (!items) {
      items = new Map();
      indexRecords(lesson, items);
      itemsById.set(lesson, items);
    }
    return items;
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
  /** Suggested answers for a book that prints no key; empty when the book has none. */
  let answerKey: Promise<AnswerKey> | undefined;
  function getAnswerKey(): Promise<AnswerKey> {
    return (answerKey ??= read(`${base}/answer-key-ai-draft.json`).then(readAnswerKey, (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return readAnswerKey(null);
      answerKey = undefined;
      throw error;
    }));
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
        const source = await getLesson(reference.lesson_number, locale);
        if (!source) throw new Error("Missing catalog lesson");
        const lesson = withoutHiddenContent(source, locale);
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
    const number = bookIdOf(id) === book.id ? lessonNumberOf(id) : null;
    return number ? getLesson(number, locale) : null;
  }
  async function getItem(id: string, locale: Language = "en") {
    const lesson = await lessonForId(id, locale);
    return lesson ? (recordsOf(lesson).get(id) ?? null) : null;
  }
  const rawIndexes = new Map<IndexKind, Promise<readonly IndexEntry[]>>();
  const indexCache = new Map<string, Promise<readonly IndexEntry[]>>();
  const documentLists = new Map<string, Promise<SearchDocument[]>>();
  const preparedIndexes = new Map<string, Promise<PreparedEntry[]>>();
  function rawIndex(kind: IndexKind): Promise<readonly IndexEntry[]> {
    return memoize(rawIndexes, kind, async () =>
      freezeSource(
        records(object(await read(manifest.generated_indexes[kind])).entries).filter(
          (entry): entry is IndexEntry =>
            typeof entry.id === "string" &&
            typeof entry.lesson_number === "number" &&
            typeof entry.section_id === "string" &&
            // The generated indexes span every manifest book, but lesson numbers
            // repeat between books: keep only this repository's book.
            entry.book_id === book.id,
        ),
      ),
    );
  }
  /** Index entries in the requested language, taking each English field from the
   * same record of the translated lesson, so identical English in two places
   * keeps its own translation. */
  async function localizeEntry(kind: IndexKind, entry: IndexEntry, locale: Language): Promise<IndexEntry> {
    const lesson = await getLesson(entry.lesson_number, locale);
    const record = lesson && recordsOf(lesson).get(entry.id);
    if (!record) return entry;
    const pick = (value: unknown, fallback: unknown) => text(value) ?? fallback;
    if (kind === "vocabulary")
      return { ...entry, definitions: { ...object(entry.definitions), en: pick(object(record.definitions).en, object(entry.definitions).en) } };
    if (kind === "grammar") {
      const translated = records(record.examples);
      return {
        ...entry,
        topic_en: pick(record.topic_en, entry.topic_en),
        explanation_en: pick(record.explanation_en, entry.explanation_en),
        examples: records(entry.examples).map((example, position) => ({
          ...example,
          translation: pick(translated[position]?.translation, example.translation),
        })),
      };
    }
    return text(entry.translation)
      ? { ...entry, translation: pick(record.translation, pick(record.english, entry.translation)) }
      : entry;
  }
  function index(kind: IndexKind, locale: Language = "en"): Promise<readonly IndexEntry[]> {
    if (locale === "en") return rawIndex(kind);
    return memoize(indexCache, `${locale}:${kind}`, async () =>
      freezeSource(await Promise.all((await rawIndex(kind)).map((entry) => localizeEntry(kind, entry, locale)))),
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
    const alt: unknown[] = [];
    if (locale !== "en")
      alt.push(
        ...(kind === "vocabulary"
          ? [object(original.definitions).en]
          : kind === "grammar"
            ? [original.topic_en, original.explanation_en, ...records(original.examples).map((e) => e.translation)]
            : [original.translation]),
      );
    if (kind === "sentences") {
      // Most printed sentences carry no English; the authored learning aids make them
      // searchable without presenting app-authored text as the source's translation.
      const hanzi = text(entry.hanzi);
      const lessonId = `${book.id}-l${String(entry.lesson_number).padStart(2, "0")}`;
      for (const language of locale === "en" ? (["en"] as const) : (["en", locale] as const)) {
        const aids = getLessonTranslations(lessonId, language);
        if (hanzi) alt.push(aids[hanzi] ?? aids[`${hanzi} ${text(entry.pinyin) ?? ""}`.trim()]);
      }
    }
    extras.alt_en = alt.filter((value) => typeof value === "string");
    return extras;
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
  /** Adds the app-authored learning translation to a sentence result, under its
   * own field so it is never presented as the source's translation. */
  function withLearningTranslation<T extends Record<string, unknown>>(entry: T, locale: Language): T {
    const hanzi = text(entry.hanzi);
    if (!hanzi || typeof entry.lesson_id !== "string") return entry;
    const aids = getLessonTranslations(entry.lesson_id, locale);
    const aid = aids[hanzi] ?? aids[`${hanzi} ${text(entry.pinyin) ?? ""}`.trim()];
    return typeof aid === "string" ? { ...entry, learning_translation: aid } : entry;
  }
  /** Everything a search reads, in lesson order. A record that does not resolve to
   * its canonical section is left out, so no result can lead nowhere. */
  function searchDocuments(kind: IndexKind, locale: Language = "en") {
    return memoize(documentLists, `${locale}:${kind}`, async () => {
      const originals = await index(kind, "en");
      const documents = await Promise.all(
        (await index(kind, locale)).map(async (entry, position): Promise<SearchDocument | null> => {
          const lesson = await getLesson(entry.lesson_number);
          if (!lesson || !sectionRecordIds(lesson).get(entry.section_id)?.has(entry.id)) return null;
          return {
            entry: kind === "sentences" ? withLearningTranslation(entry, locale) : entry,
            extras: await searchExtras(kind, entry, originals[position], locale),
          };
        }),
      );
      return documents.filter((document) => document !== null).sort((a, b) => compareEntries(a.entry, b.entry));
    });
  }
  function searchIndex(kind: IndexKind, locale: Language = "en") {
    return memoize(preparedIndexes, `${locale}:${kind}`, async () =>
      (await searchDocuments(kind, locale)).map((document) => prepareEntry(kind, document)),
    );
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
    const searchIn = async (kind: IndexKind) =>
      searchPrepared(await searchIndex(kind, locale), kind, query, { lessonNumber, limit: bounded, language, wholeWord });
    if (scope !== "all") return searchIn(scope);
    // Tag each merged entry with its index so the reader can present it.
    const groups = await Promise.all(
      SEARCH_KINDS.map(async (kind) => (await searchIn(kind)).map((entry) => ({ ...entry, index_type: kind }))),
    );
    return interleave(groups, bounded).sort(compareEntries);
  }
  /**
   * Every practice character in the vocabulary index, in lesson order, with
   * the first source entry plus every vocabulary occurrence. Search results are paged, so this
   * is the only complete character inventory the writing surface can use.
   */
  const characterLists = new Map<Language, Promise<readonly CharacterEntry[]>>();
  function listCharacters(locale: Language = "en") {
    return memoize(characterLists, locale, async () => freezeSource(await buildCharacters(locale)));
  }
  async function buildCharacters(locale: Language) {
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
    return {
      schema_version: manifest.schema_version,
      // Without a source revision the payload hash stands in for it.
      corpus_revision:
        sourceRevision ??
        createHash("sha256").update(JSON.stringify(data)).digest("hex"),
      data,
      coverage,
    };
  }
  return {
    book,
    manifest,
    getLesson,
    getAppendix,
    getAnswerKey,
    getItem,
    listLessons,
    index,
    search,
    searchDocuments,
    searchIndex,
    listCharacters,
    envelope,
    /** Pinyin of Chinese text from printed vocabulary pinyin, if any resolves. */
    derivedPinyin: async (chinese: string) => derivePinyin(chinese, await pinyinLexicon()),
  };
}
