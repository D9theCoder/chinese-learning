import { readFile, realpath } from "node:fs/promises";
import { dirname, resolve, relative, isAbsolute } from "node:path";
import { createHash } from "node:crypto";
import type { CorpusManifest } from "./manifest.generated";
import type { BookMetadata } from "./book.generated";
import type { LessonCorpus, Section } from "./lesson.generated";
import type { AppendixRecord } from "./appendix.generated";
import { createValidator } from "./schema-validation";
import { findRecord, object, records, text } from "./content";
import { SUPPORTED_SCHEMA_VERSION } from "./version.generated";

export type LessonSummary = Pick<
  LessonCorpus,
  "id" | "lesson_number" | "title" | "source" | "extraction"
> & {
  sectionCount: number;
  vocabularyCount: number;
  verificationStatuses: string[];
};
export type IndexKind = "vocabulary" | "grammar" | "sentences";
export type IndexEntry = Record<string, unknown> & {
  id: string;
  lesson_number: number;
  section_id: string;
};

export async function createRepository(
  rootPath: string,
  sourceRevision?: string,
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
  const manifest = validate<CorpusManifest>(
    "manifest",
    await read("manifest.json"),
    "manifest.json",
  );
  const bookRef = manifest.books.find((book) => book.id === "dc2-ec1");
  if (manifest.schema_version !== SUPPORTED_SCHEMA_VERSION)
    throw new Error(
      "This corpus schema version is unsupported. Review and regenerate application types before upgrading.",
    );
  if (!bookRef) throw new Error("The supplied book dc2-ec1 is not mounted");
  const book = validate<BookMetadata>(
    "book",
    await read(bookRef.path),
    bookRef.path,
  );
  const base = dirname(bookRef.path);
  if (book.schema_version !== manifest.schema_version)
    throw new Error("Book schema version does not match its manifest");
  async function getLesson(number: number): Promise<LessonCorpus | null> {
    const reference = book.lessons.find(
      (lesson) => lesson.lesson_number === number,
    );
    if (!reference) return null;
    const path = `${base}/${reference.file}`;
    const lesson = validate<LessonCorpus>("lesson", await read(path), path);
    if (
      lesson.id !== reference.id ||
      lesson.lesson_number !== number ||
      lesson.book_id !== book.id ||
      lesson.schema_version !== manifest.schema_version
    )
      throw new Error("Lesson identity does not match book metadata");
    return lesson;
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
  async function index(kind: IndexKind): Promise<IndexEntry[]> {
    const path = manifest.generated_indexes[kind];
    const data = object(await read(path));
    return records(data.entries).filter(
      (entry): entry is IndexEntry =>
        typeof entry.id === "string" &&
        typeof entry.lesson_number === "number" &&
        typeof entry.section_id === "string",
    );
  }
  async function search(
    kind: IndexKind,
    query: string,
    lessonNumber?: number,
    limit = 30,
  ) {
    const normalized = query.normalize("NFC").toLocaleLowerCase();
    const fields =
      kind === "vocabulary"
        ? ["hanzi", "pinyin", "definitions"]
        : kind === "grammar"
          ? ["topic_zh", "topic_en", "explanation_zh", "explanation_en"]
          : ["hanzi", "pinyin"];
    const results = (await index(kind))
      .filter(
        (entry) =>
          (lessonNumber === undefined ||
            entry.lesson_number === lessonNumber) &&
          fields.some((field) => {
            const value =
              typeof entry[field] === "object"
                ? Object.values(object(entry[field])).join(" ")
                : (text(entry[field]) ?? "");
            return value.toLocaleLowerCase().includes(normalized);
          }),
      )
      .sort(
        (a, b) => a.lesson_number - b.lesson_number || a.id.localeCompare(b.id),
      )
      .slice(0, Math.min(50, Math.max(1, limit)));
    // A search result must resolve to its canonical record and section.
    const lessonPromises = new Map<number, Promise<LessonCorpus | null>>();
    for (const entry of results)
      if (!lessonPromises.has(entry.lesson_number))
        lessonPromises.set(entry.lesson_number, getLesson(entry.lesson_number));
    const checked = await Promise.all(
      results.map(async (entry) => {
        const lesson = await lessonPromises.get(entry.lesson_number);
        const section = lesson?.sections.find(
          (section) => section.id === entry.section_id,
        );
        return section && findRecord(section.content, entry.id) ? entry : null;
      }),
    );
    return checked.filter((entry): entry is IndexEntry => entry !== null);
  }
  async function lookupVocabulary(hanzi: string, number?: number) {
    return (await index("vocabulary")).filter(
      (entry) =>
        entry.hanzi === hanzi &&
        (number === undefined || entry.lesson_number === number),
    );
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
    searchGrammar: (query: string) => search("grammar", query),
    searchSentences: (query: string) => search("sentences", query),
    envelope,
  };
}
