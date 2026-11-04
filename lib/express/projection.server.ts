import "server-only";
import type { Language } from "@/lib/i18n";
import { compactPinyin, compactPinyinQuery } from "@/lib/corpus/pinyin";
import { createHash } from "node:crypto";
import { findRecord, object, records, text, normalizePinyin } from "@/lib/corpus/content";
import { getLessonTranslations } from "@/lib/learning/translations";
import { sourceLink } from "./source-link";
import { categoryLabels, grammarCategories, type BrowsePage, type ExpressOverview, type LearningEntry, type Locator, type Topic } from "./types";
import type { ExpressSource } from "./catalog.server";

export class ExpressRequestError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export type BrowseOptions = { book?: string; lesson?: number; category?: string; query: string; language: string; limit: number; after?: string };
export function parseBrowse(params: URLSearchParams): BrowseOptions {
  const lesson = params.get("lesson");
  const limit = params.get("limit") ?? "50";
  const query = params.get("q") ?? "";
  const language = params.get("language") ?? "all";
  const after = params.get("after") ?? undefined;
  if (lesson !== null && !/^[1-9]\d{0,4}$/.test(lesson)) throw new ExpressRequestError("Choose a valid chapter.");
  if (!/^\d{1,3}$/.test(limit) || Number(limit) < 1 || Number(limit) > 100) throw new ExpressRequestError("Use a result limit from 1 to 100.");
  if (query.length > 100 || (after?.length ?? 0) > 2000) throw new ExpressRequestError("The browse request is too long.");
  if (!["all", "hanzi", "pinyin", "english"].includes(language)) throw new ExpressRequestError("Choose a valid search language.");
  return { book: params.get("book") ?? undefined, lesson: lesson === null ? undefined : Number(lesson),
    category: params.get("category") ?? undefined, query, language, limit: Number(limit), after };
}

/** Curated titles, descriptions and rationales in another language; keys are
 * `course/<id>/title`, `topic/<id>/<field or itemId>` and `grammar/<pointId>`. */
function localizeCatalog(catalog: ExpressSource["catalog"], strings: Readonly<Record<string, string>>) {
  if (Object.keys(strings).length === 0) return catalog;
  const pick = (key: string, fallback: string) => Object.hasOwn(strings, key) ? strings[key] : fallback;
  return { ...catalog,
    courses: catalog.courses.map((course) => ({ ...course,
      title: pick(`course/${course.id}/title`, course.title), coverage: pick(`course/${course.id}/coverage`, course.coverage) })),
    topics: catalog.topics.map((topic) => ({ ...topic,
      title: pick(`topic/${topic.id}/title`, topic.title), description: pick(`topic/${topic.id}/description`, topic.description),
      entries: topic.entries.map((entry) => ({ ...entry, rationale: pick(`topic/${topic.id}/${entry.itemId}`, entry.rationale) })) })),
    grammar: catalog.grammar.map((point) => ({ ...point, rationale: pick(`grammar/${point.pointId}`, point.rationale) })) };
}

export async function createExpressService(source: ExpressSource, language: Language = "en") {
  const catalog = localizeCatalog(source.catalog, await source.curation(language));
  const byId = new Map(catalog.records.map((locator) => [`${locator.bookId}:${locator.itemId}`, locator]));
  const lessons = new Map<string, ReturnType<Awaited<ReturnType<typeof source.repository>>["getLesson"]>>();
  async function lessonFor(locator: Locator) {
    const key = `${locator.bookId}:${locator.lessonId}`;
    let pending = lessons.get(key);
    if (!pending) {
      pending = source.repository(locator.bookId).then((repo) => repo.getLesson(locator.lessonNumber, language)).catch((error: unknown) => {
        lessons.delete(key);
        throw error;
      });
      lessons.set(key, pending);
    }
    const lesson = await pending;
    if (!lesson || lesson.id !== locator.lessonId) throw new Error("Stale Express lesson locator");
    return lesson;
  }
  async function project(locator: Locator): Promise<LearningEntry> {
    const lesson = await lessonFor(locator);
    const section = lesson.sections[locator.sectionOrder];
    if (section?.id !== locator.sectionId) throw new Error("Stale Express section locator");
    const record = findRecord(section.content, locator.itemId);
    if (!record) throw new Error("Stale Express item locator");
    const allAids = getLessonTranslations(lesson.id, language);
    const aids: Record<string, string> = {};
    function collect(value: unknown) {
      if (typeof value === "string" && Object.hasOwn(allAids, value)) aids[value] = allAids[value];
      else if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === "object") Object.values(value).forEach(collect);
    }
    collect(record);
    const supplied = text(object(record.definitions).en) ?? text(record.translation) ?? text(record.explanation_en) ?? text(record.english);
    const chinese = text(record.hanzi) ?? text(record.explanation_zh);
    const added = chinese && Object.hasOwn(aids, chinese) ? aids[chinese] : undefined;
    return { locator, record, group: text(section.title?.en) ?? text(section.title?.zh) ?? "Source entries",
      source: object(record.source ?? section.source), verification: object(record.verification ?? section.verification),
      sourceHref: sourceLink(locator), aids,
      english: { text: supplied ?? added ?? null, provenance: supplied ? "source" : added ? "learning_aid" : "unavailable" } };
  }
  function locatorFor(bookId: string, itemId: string) {
    const locator = byId.get(`${bookId}:${itemId}`);
    if (!locator) throw new ExpressRequestError("This source entry is unavailable.", 404);
    return locator;
  }
  function requireBook(bookId: string | undefined) {
    const book = catalog.books.find((book) => book.id === bookId);
    if (!book) throw new ExpressRequestError("Choose an available source book.", 404);
    return book;
  }
  async function overview(): Promise<ExpressOverview> {
    const books = await Promise.all(catalog.books.map(async (book) => {
      const repo = await source.repository(book.id);
      const chapters = await Promise.all(book.chapters.map(async (chapter) => {
        const lesson = await repo.getLesson(chapter.lessonNumber, language);
        if (!lesson) throw new Error("Missing Express chapter");
        return { ...chapter, bookId: book.id, title: object(lesson.title) };
      }));
      return { id: book.id, title: text(repo.book.title.en) ?? text(repo.book.title.zh) ?? book.id, chapters };
    }));
    return { books, categories: grammarCategories.map((id) => ({ id, title: categoryLabels[id], count: catalog.grammar.filter((item) => item.category === id).length })),
      courses: [...catalog.courses].sort((a, b) => a.level - b.level).map((course) => {
        const topics = publishedTopics(course.id);
        return { ...course, topicCount: topics.length, entryCount: new Set(topics.flatMap((topic) => topic.entries.map((entry) => `${entry.bookId}:${entry.itemId}`))).size };
      }), coverage: catalog.coverage };
  }
  function publishedTopics(courseId: string) {
    return catalog.topics.filter((topic) => topic.courseId === courseId && topic.status === "published").sort((a, b) => a.order - b.order);
  }
  function courseTopics(courseId: string) {
    const course = catalog.courses.find((course) => course.id === courseId);
    if (!course) throw new ExpressRequestError("This course is unavailable.", 404);
    return { course, topics: course.status === "published" ? publishedTopics(courseId).map(({ entries, ...topic }) => ({ ...topic,
      count: entries.length, sentenceCount: entries.filter((entry) => locatorFor(entry.bookId, entry.itemId).kind === "sentence").length,
      wordCount: entries.filter((entry) => locatorFor(entry.bookId, entry.itemId).kind === "word").length })) : [] };
  }
  async function paginate(locators: Locator[], options: BrowseOptions, scope: string, topic?: Topic): Promise<BrowsePage> {
    let entries = await Promise.all(locators.map(project));
    if (options.query) {
      const q = options.query.toLocaleLowerCase();
      const compactQuery = compactPinyinQuery(options.query);
      const derived = await Promise.all(entries.map(async ({ record, locator }) => {
        const topic = text(record.topic_zh);
        return topic ? (await source.repository(locator.bookId)).derivedPinyin(topic) : undefined;
      }));
      entries = entries.filter(({ record, english, aids }, position) => {
        const examples = records(record.examples);
        // Some grammar headings store printed pinyin in topic_en.
        const title = text(record.topic_en);
        const pinyinTitle = title && /[\u0300\u0301\u0304\u030c]/u.test(title.normalize("NFD"));
        const fields = {
          hanzi: [record.hanzi, record.topic_zh, record.explanation_zh, ...examples.map((example) => example.hanzi)],
          pinyin: [record.pinyin, derived[position], pinyinTitle ? title : undefined, ...examples.map((example) => example.pinyin)],
          english: [english.text, pinyinTitle ? undefined : title, ...examples.map((example) => text(example.translation) ?? aids[String(example.hanzi)])],
        };
        return Object.entries(fields).some(([key, values]) => (options.language === "all" || options.language === key) &&
          values.some((value) => typeof value === "string" && (value.toLocaleLowerCase().includes(q) ||
            (key === "pinyin" && (normalizePinyin(value).includes(normalizePinyin(q)) ||
              (compactQuery !== undefined && compactPinyin(value).includes(compactQuery)))))));
      });
    }
    const binding = createHash("sha256").update(JSON.stringify([scope, options.book, options.lesson, options.category, options.query, options.language, catalog.express_revision])).digest("hex");
    let offset = 0;
    if (options.after) {
      try {
        const cursor = JSON.parse(Buffer.from(options.after, "base64url").toString("utf8"));
        if (cursor.binding !== binding || !Number.isSafeInteger(cursor.offset) || cursor.offset < 1 || cursor.offset > entries.length) throw new Error();
        offset = cursor.offset;
      } catch { throw new ExpressRequestError("This list changed or its position is invalid. Refresh to start again.", 409); }
    }
    const page = entries.slice(offset, offset + options.limit);
    if (topic) await Promise.all(page.map(async (entry) => {
      const reference = topic.entries.find((ref) => ref.bookId === entry.locator.bookId && ref.itemId === entry.locator.itemId);
      entry.context = await Promise.all((reference?.contextIds ?? []).map((id) => project(locatorFor(entry.locator.bookId, id))));
    }));
    return { entries: page, available: entries.length, next_cursor: offset + page.length < entries.length
      ? Buffer.from(JSON.stringify({ binding, offset: offset + page.length })).toString("base64url") : null };
  }
  async function words(options: BrowseOptions) {
    const book = requireBook(options.book);
    if (!book.chapters.some((chapter) => chapter.lessonNumber === options.lesson)) throw new ExpressRequestError("This chapter is unavailable.", 404);
    return paginate(catalog.records.filter((item) => item.bookId === book.id && item.lessonNumber === options.lesson && item.kind === "word"), options, "words");
  }
  async function grammar(options: BrowseOptions) {
    requireBook(options.book);
    if (!grammarCategories.includes(options.category as typeof grammarCategories[number])) throw new ExpressRequestError("Choose a grammar category.");
    if (options.lesson && !requireBook(options.book).chapters.some((chapter) => chapter.lessonNumber === options.lesson)) throw new ExpressRequestError("This chapter is unavailable.", 404);
    const members = new Set(catalog.grammar.filter((item) => item.bookId === options.book && item.category === options.category).map((item) => item.pointId));
    return paginate(catalog.records.filter((item) => item.bookId === options.book && members.has(item.itemId) && (!options.lesson || item.lessonNumber === options.lesson)), options, "grammar");
  }
  async function grammarDetail(book: string, category: string, pointId: string) {
    if (!catalog.grammar.some((item) => item.bookId === book && item.category === category && item.pointId === pointId)) throw new ExpressRequestError("This grammar point is unavailable in this category.", 404);
    return project(locatorFor(book, pointId));
  }
  async function topicEntries(courseId: string, topicId: string, options: BrowseOptions) {
    const { course } = courseTopics(courseId);
    const topic = catalog.topics.find((topic) => topic.courseId === courseId && topic.id === topicId && topic.status === "published");
    if (course.status !== "published" || !topic) throw new ExpressRequestError("This topic is not available yet.", 404);
    return paginate(topic.entries.map((entry) => locatorFor(entry.bookId, entry.itemId)), options, `${courseId}/${topicId}`, topic);
  }
  function envelope<T>(data: T, coverage: Record<string, unknown> = {}) {
    return { schema_version: "1.0.0", corpus_revision: catalog.corpus_revision, express_revision: catalog.express_revision,
      content_sha256: createHash("sha256").update(JSON.stringify(data)).digest("hex"), data, coverage };
  }
  return { overview, words, grammar, grammarDetail, courseTopics, topicEntries, envelope };
}
