import "server-only";
import type { Language } from "@/lib/i18n";
import { compactPinyin, compactPinyinQuery } from "@/lib/corpus/pinyin";
import { createHash } from "node:crypto";
import { findRecord, object, records, text, normalizePinyin } from "@/lib/corpus/content";
import { getLessonTranslations } from "@/lib/learning/translations";
import { memoize } from "@/lib/corpus/helpers";
import { hasToneMarks } from "@/lib/corpus/pinyin";
import { buildLearningPlan } from "@/lib/lessons/curation";
import { withoutHiddenContent } from "@/lib/lessons/hidden-sections";
import { sourceLink } from "./source-link";
import {
  categoryLabels,
  grammarCategories,
  type BrowsePage,
  type ExpressLessonDetail,
  type ExpressLessonsList,
  type ExpressLessonSummary,
  type ExpressOverview,
  type GrammarIndexPoint,
  type GrammarIndexResponse,
  type LearningEntry,
  type Locator,
  type PlanetRegionSummary,
  type PlanetsMapResponse,
  type WorldGrammarPoint,
  type WorldGrammarResponse,
  type WorldWordsRegion,
  type WorldWordsResponse,
} from "./types";
import type { ExpressSource } from "./catalog.server";
import planetFile from "./world/planets.json";
import { readCast, readRegionContent, wordIdsOf, type CastMember } from "./world/content.server";
import { buildPlanets, regionNodes } from "./world/planets";
import { contentRevision } from "./world/papers";
import type { RegionContent } from "./world/items";
import type { Planet, PlanetConfig, RegionRef, WorldNode } from "./world/types";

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
 * `planet/<id>/title` and `grammar/<pointId>`. */
function localizeCatalog(catalog: ExpressSource["catalog"], strings: Readonly<Record<string, string>>) {
  if (Object.keys(strings).length === 0) return catalog;
  const pick = (key: string, fallback: string) => Object.hasOwn(strings, key) ? strings[key] : fallback;
  return { ...catalog,
    grammar: catalog.grammar.map((point) => ({ ...point, rationale: pick(`grammar/${point.pointId}`, point.rationale) })) };
}

function collectSourceLinks(
  bookId: string,
  lessonNumber: number,
  value: unknown,
  out: Record<string, string>,
) {
  if (Array.isArray(value)) {
    for (const item of value) collectSourceLinks(bookId, lessonNumber, item, out);
    return;
  }
  if (!value || typeof value !== "object") return;
  const obj = value as Record<string, unknown>;
  if (typeof obj.id === "string" && obj.id) {
    const href = sourceLink({ bookId, lessonNumber, itemId: obj.id });
    if (href) out[obj.id] = href;
  }
  for (const child of Object.values(obj)) {
    if (child && typeof child === "object") collectSourceLinks(bookId, lessonNumber, child, out);
  }
}

export async function createExpressService(source: ExpressSource, language: Language = "en") {
  const catalog = localizeCatalog(source.catalog, await source.curation(language));
  const byId = new Map(catalog.records.map((locator) => [`${locator.bookId}:${locator.itemId}`, locator]));
  const lessonsMap = new Map<string, ReturnType<Awaited<ReturnType<typeof source.repository>>["getLesson"]>>();
  async function lessonFor(locator: Locator) {
    const key = `${locator.bookId}:${locator.lessonId}`;
    const lesson = await memoize(lessonsMap, key, () =>
      source.repository(locator.bookId).then((repo) => repo.getLesson(locator.lessonNumber, language)),
    );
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
      coverage: catalog.coverage };
  }
  async function lessons(bookId?: string): Promise<ExpressLessonsList> {
    const book = requireBook(bookId ?? catalog.books[0]?.id);
    const repo = await source.repository(book.id);
    const chapters = [...book.chapters].sort((a, b) => a.lessonNumber - b.lessonNumber);
    const summaries: ExpressLessonSummary[] = await Promise.all(
      chapters.map(async (chapter) => {
        const stored = await repo.getLesson(chapter.lessonNumber, language);
        if (!stored) throw new ExpressRequestError("This lesson is unavailable.", 404);
        const lesson = withoutHiddenContent(stored, language);
        const plan = buildLearningPlan(lesson);
        const coreSectionIds = plan.core.map((item) => item.section.id);
        const optionalSectionIds = plan.optional.map((item) => item.section.id);
        const exerciseCount = [...plan.core, ...plan.optional]
          .filter((item) => item.section.type === "exercise")
          .reduce((sum, item) => sum + records(item.section.content.exercises).length + (item.optionalExercises?.length ?? 0), 0);
        const grammarCount = lesson.sections
          .filter((section) => section.type === "grammar")
          .reduce((sum, section) => sum + records(section.content.points).length, 0);
        return {
          bookId: book.id,
          lessonNumber: chapter.lessonNumber,
          lessonId: lesson.id,
          title: object(lesson.title),
          coreSectionIds,
          optionalSectionIds,
          wordCount: chapter.wordCount,
          exerciseCount,
          grammarCount,
        };
      }),
    );
    return {
      bookId: book.id,
      bookTitle: text(repo.book.title.en) ?? text(repo.book.title.zh) ?? book.id,
      lessons: summaries,
    };
  }
  async function lessonDetail(lessonNumber: number, bookId?: string): Promise<ExpressLessonDetail> {
    const book = requireBook(bookId ?? catalog.books[0]?.id);
    if (!book.chapters.some((chapter) => chapter.lessonNumber === lessonNumber)) {
      throw new ExpressRequestError("This lesson is unavailable.", 404);
    }
    const repo = await source.repository(book.id);
    const stored = await repo.getLesson(lessonNumber, language);
    if (!stored) throw new ExpressRequestError("This lesson is unavailable.", 404);
    const lesson = withoutHiddenContent(stored, language);
    const plan = buildLearningPlan(lesson);
    const translations = getLessonTranslations(lesson.id, language);
    const sourceLinks: Record<string, string> = {};
    collectSourceLinks(book.id, lessonNumber, lesson, sourceLinks);
    return {
      bookId: book.id,
      lesson,
      plan,
      translations,
      revision: catalog.corpus_revision,
      sourceLinks,
    };
  }
  async function paginate(locators: Locator[], options: BrowseOptions, scope: string): Promise<BrowsePage> {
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
  async function grammarIndex(bookId?: string): Promise<GrammarIndexResponse> {
    const book = requireBook(bookId ?? catalog.books[0]?.id);
    const assignmentsById = new Map(
      catalog.grammar
        .filter((item) => item.bookId === book.id)
        .map((item) => [item.pointId, item]),
    );
    const grammarLocators = catalog.records.filter(
      (item) => item.bookId === book.id && item.kind === "grammar" && assignmentsById.has(item.itemId),
    );
    const projected = await Promise.all(grammarLocators.map(project));
    const pointsByCategory = new Map<typeof grammarCategories[number], GrammarIndexPoint[]>(
      grammarCategories.map((category) => [category, []]),
    );
    for (const entry of projected) {
      const assignment = assignmentsById.get(entry.locator.itemId);
      if (!assignment) continue;
      const topicEn = text(entry.record.topic_en);
      const topicIsPinyin = Boolean(topicEn && hasToneMarks(topicEn));
      const rawGloss = !topicIsPinyin && topicEn ? topicEn : entry.english.text;
      const gloss = rawGloss
        ? rawGloss.split(/(?<=[.!?])\s+/u)[0] ?? rawGloss
        : null;
      const glossProvenance =
        !topicIsPinyin && topicEn
          ? "source"
          : entry.english.text
            ? entry.english.provenance
            : "unavailable";
      pointsByCategory.get(assignment.category)!.push({
        bookId: book.id,
        pointId: assignment.pointId,
        category: assignment.category,
        pattern: text(entry.record.topic_zh) ?? assignment.pointId,
        gloss,
        glossProvenance,
        lessonNumber: entry.locator.lessonNumber,
        lessonId: entry.locator.lessonId,
        sectionId: entry.locator.sectionId,
        rationale: assignment.rationale,
        sourceHref: entry.sourceHref,
      });
    }
    return {
      bookId: book.id,
      groups: grammarCategories.map((category) => ({
        id: category,
        title: categoryLabels[category],
        points: pointsByCategory.get(category) ?? [],
      })),
      unclassified: catalog.coverage.unclassified,
    };
  }
  async function grammarDetail(book: string, category: string, pointId: string) {
    if (!catalog.grammar.some((item) => item.bookId === book && item.category === category && item.pointId === pointId)) throw new ExpressRequestError("This grammar point is unavailable in this category.", 404);
    return project(locatorFor(book, pointId));
  }
  const planetStrings: Record<string, string> = await source.curation(language);
  /** Planets in HSK order with their derived regions; titles localised like other curated strings. */
  async function planets(): Promise<Planet[]> {
    return buildPlanets(planetFile.planets as PlanetConfig[], catalog.books).map((planet) => ({
      ...planet,
      title: Object.hasOwn(planetStrings, `planet/${planet.id}/title`) ? planetStrings[`planet/${planet.id}/title`] : planet.title,
    }));
  }
  /** A book word joined into a region: what the level player shows and plays. */
  type RegionWord = {
    id: string; hanzi: string | null; pinyin: string | null; meaning: string | null;
    sourceHref: string | null;
    /** Words are read aloud by the device voice from their Hanzi. */
    audio: "device-voice";
  };
  type RegionResponse = {
    planet: Pick<Planet, "id" | "hskLevel" | "title" | "status" | "artId">;
    region: RegionRef & { title: string | null; hook: string | null };
    /** `coming-soon` while the region has no authored content. */
    status: "authored" | "coming-soon";
    nodes: WorldNode[];
    content: RegionContent | null;
    /** Hash of the scored pool (see papers.ts); changes whenever authored items change, which `express_revision` does not track. */
    contentRevision: string | null;
    cast: CastMember[];
    words: Record<string, RegionWord>;
  };
  /** One region: authored content joined with the book's vocabulary records. */
  async function region(planetId: string, order: number): Promise<RegionResponse> {
    const planet = (await planets()).find((entry) => entry.id === planetId);
    if (!planet) throw new ExpressRequestError("This planet is unavailable.", 404);
    if (planet.status === "locked") throw new ExpressRequestError("This planet is locked.", 403);
    const ref = planet.regions.find((entry) => entry.order === order);
    if (!ref) throw new ExpressRequestError("This region is unavailable.", 404);
    const summary = { id: planet.id, hskLevel: planet.hskLevel, title: planet.title, status: planet.status, artId: planet.artId };
    const content = await readRegionContent(planet.id, ref.order);
    if (!content) return { planet: summary, region: { ...ref, title: null, hook: null }, status: "coming-soon", nodes: [], content: null, contentRevision: null, cast: [], words: {} };
    if (content.lessonId !== ref.lessonId) throw new Error("Authored region content is for a different lesson");
    const words: Record<string, RegionWord> = {};
    for (const id of wordIdsOf(content)) {
      const entry = await project(locatorFor(ref.bookId, id));
      words[id] = { id, hanzi: text(entry.record.hanzi) ?? null, pinyin: text(entry.record.pinyin) ?? null,
        meaning: entry.english.text, sourceHref: entry.sourceHref, audio: "device-voice" };
    }
    const cast = (await readCast()).filter((member) => content.castIds.includes(member.id));
    return { planet: summary, region: { ...ref, title: content.title, hook: content.hook }, status: "authored",
      nodes: regionNodes(content.id, content.levels.length), content, contentRevision: contentRevision(content), cast, words };
  }
  async function planetsMap(): Promise<PlanetsMapResponse> {
    const allPlanets = await planets();
    const bookById = new Map(catalog.books.map((book) => [book.id, book]));
    const grammarAssignmentsByBook = new Map<string, Set<string>>();
    for (const item of catalog.grammar) {
      let set = grammarAssignmentsByBook.get(item.bookId);
      if (!set) {
        set = new Set();
        grammarAssignmentsByBook.set(item.bookId, set);
      }
      set.add(item.pointId);
    }
    const regionSummaries: Record<string, PlanetRegionSummary> = {};
    const repoCache = new Map<string, Awaited<ReturnType<typeof source.repository>>>();
    for (const planet of allPlanets) {
      if (planet.status !== "published") continue;
      await Promise.all(
        planet.regions.map(async (ref) => {
          const content = await readRegionContent(planet.id, ref.order);
          const nodes = content ? regionNodes(content.id, content.levels.length) : [];
          const chapter = bookById.get(ref.bookId)?.chapters.find((item) => item.lessonNumber === ref.lessonNumber);
          let repo = repoCache.get(ref.bookId);
          if (!repo) {
            repo = await source.repository(ref.bookId);
            repoCache.set(ref.bookId, repo);
          }
          const lesson = await repo.getLesson(ref.lessonNumber, language);
          const assignedIds = grammarAssignmentsByBook.get(ref.bookId);
          const grammarCount = assignedIds
            ? catalog.records.filter(
                (item) =>
                  item.bookId === ref.bookId &&
                  item.lessonNumber === ref.lessonNumber &&
                  item.kind === "grammar" &&
                  assignedIds.has(item.itemId),
              ).length
            : 0;
          regionSummaries[ref.id] = {
            id: ref.id,
            planetId: planet.id,
            order: ref.order,
            lessonNumber: ref.lessonNumber,
            lessonId: ref.lessonId,
            bookId: ref.bookId,
            title: content?.title ?? null,
            hook: content?.hook ?? null,
            status: content ? "authored" : "coming-soon",
            levelCount: content ? content.levels.length : 0,
            assessmentCount: nodes.filter((node) => node.kind === "assessment").length,
            nodes,
            wordCount: chapter?.wordCount ?? 0,
            grammarCount,
            lessonTitle: lesson ? object(lesson.title) : {},
          };
        }),
      );
    }
    return { planets: allPlanets, regionSummaries, coverage: catalog.coverage };
  }
  async function worldWords(): Promise<WorldWordsResponse> {
    const allPlanets = await planets();
    const activePlanet = allPlanets.find((planet) => planet.status === "published") ?? allPlanets[0];
    if (!activePlanet) throw new ExpressRequestError("No published planet is available.", 404);
    const repoCache = new Map<string, Awaited<ReturnType<typeof source.repository>>>();
    const wordLocatorsByLesson = new Map<string, Locator[]>();
    for (const locator of catalog.records) {
      if (locator.kind !== "word") continue;
      const key = `${locator.bookId}:${locator.lessonNumber}`;
      const list = wordLocatorsByLesson.get(key) ?? [];
      list.push(locator);
      wordLocatorsByLesson.set(key, list);
    }
    const regions: WorldWordsRegion[] = await Promise.all(
      activePlanet.regions.map(async (ref) => {
        const content = await readRegionContent(activePlanet.id, ref.order);
        let repo = repoCache.get(ref.bookId);
        if (!repo) {
          repo = await source.repository(ref.bookId);
          repoCache.set(ref.bookId, repo);
        }
        const lesson = await repo.getLesson(ref.lessonNumber, language);
        const locators = [...(wordLocatorsByLesson.get(`${ref.bookId}:${ref.lessonNumber}`) ?? [])].sort(
          (a, b) => a.sectionOrder - b.sectionOrder || a.order - b.order,
        );
        const entries = await Promise.all(locators.map(project));
        const groups: { id: string; title: string; entries: LearningEntry[] }[] = [];
        for (const entry of entries) {
          const last = groups[groups.length - 1];
          if (!last || last.id !== entry.locator.sectionId) {
            groups.push({ id: entry.locator.sectionId, title: entry.group, entries: [entry] });
          } else {
            last.entries.push(entry);
          }
        }
        return {
          id: ref.id,
          planetId: activePlanet.id,
          order: ref.order,
          lessonNumber: ref.lessonNumber,
          lessonId: ref.lessonId,
          bookId: ref.bookId,
          title: content?.title ?? null,
          lessonTitle: lesson ? object(lesson.title) : {},
          wordCount: entries.length,
          groups,
        };
      }),
    );
    const totalWords = regions.reduce((sum, region) => sum + region.wordCount, 0);
    return { planetId: activePlanet.id, planetTitle: activePlanet.title, regions, totalWords };
  }
  async function worldGrammar(bookId?: string): Promise<WorldGrammarResponse> {
    const book = requireBook(bookId ?? catalog.books[0]?.id);
    const allPlanets = await planets();
    const activePlanet =
      allPlanets.find((planet) => planet.status === "published" && planet.bookIds.includes(book.id)) ??
      allPlanets.find((planet) => planet.status === "published") ??
      allPlanets[0];
    if (!activePlanet) throw new ExpressRequestError("No published planet is available.", 404);

    const regionByLessonId = new Map<string, { regionId: string; order: number; title: string | null }>();
    await Promise.all(
      activePlanet.regions.map(async (ref) => {
        const content = await readRegionContent(activePlanet.id, ref.order);
        regionByLessonId.set(ref.lessonId, {
          regionId: ref.id,
          order: ref.order,
          title: content?.title ?? null,
        });
      }),
    );

    const assignmentsById = new Map(
      catalog.grammar
        .filter((item) => item.bookId === book.id)
        .map((item) => [item.pointId, item]),
    );
    const grammarLocators = catalog.records.filter(
      (item) => item.bookId === book.id && item.kind === "grammar" && assignmentsById.has(item.itemId),
    );
    const projected = await Promise.all(grammarLocators.map(project));
    const pointsByCategory = new Map<typeof grammarCategories[number], WorldGrammarPoint[]>(
      grammarCategories.map((category) => [category, []]),
    );

    for (const entry of projected) {
      const assignment = assignmentsById.get(entry.locator.itemId);
      if (!assignment) continue;
      const topicEn = text(entry.record.topic_en);
      const topicIsPinyin = Boolean(topicEn && hasToneMarks(topicEn));
      const rawGloss = !topicIsPinyin && topicEn ? topicEn : entry.english.text;
      const gloss = rawGloss
        ? rawGloss.split(/(?<=[.!?])\s+/u)[0] ?? rawGloss
        : null;
      const glossProvenance =
        !topicIsPinyin && topicEn
          ? "source"
          : entry.english.text
            ? entry.english.provenance
            : "unavailable";
      const regionInfo = regionByLessonId.get(entry.locator.lessonId);
      pointsByCategory.get(assignment.category)!.push({
        bookId: book.id,
        pointId: assignment.pointId,
        category: assignment.category,
        pattern: text(entry.record.topic_zh) ?? assignment.pointId,
        gloss,
        glossProvenance,
        lessonNumber: entry.locator.lessonNumber,
        lessonId: entry.locator.lessonId,
        sectionId: entry.locator.sectionId,
        rationale: assignment.rationale,
        sourceHref: entry.sourceHref,
        entry,
        planetId: activePlanet.id,
        regionId: regionInfo?.regionId ?? null,
        regionOrder: regionInfo?.order ?? null,
        regionTitle: regionInfo?.title ?? null,
      });
    }

    return {
      bookId: book.id,
      planetId: activePlanet.id,
      groups: grammarCategories.map((category) => ({
        id: category,
        title: categoryLabels[category],
        points: pointsByCategory.get(category) ?? [],
      })),
      unclassified: catalog.coverage.unclassified,
    };
  }
  function envelope<T>(data: T, coverage: Record<string, unknown> = {}) {
    return { schema_version: "1.0.0", corpus_revision: catalog.corpus_revision, express_revision: catalog.express_revision,
      data, coverage };
  }
  return { overview, lessons, lessonDetail, words, worldWords, grammar, grammarIndex, worldGrammar, grammarDetail, planets, planetsMap, region, envelope };
}
