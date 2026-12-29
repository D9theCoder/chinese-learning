import type { Language } from "@/lib/i18n";
import { bookIdOf, lessonNumberOf, lessonRank } from "./ids";
import type { createRepository, IndexEntry } from "./repository";
import { SEARCH_KINDS, type IndexKind, type SearchLanguage, type SearchScope } from "./search-options";

export type CorpusRepository = Awaited<ReturnType<typeof createRepository>>;

export type LibrarySearch = {
  scope: SearchScope;
  query: string;
  /** Search one lesson only. */
  lessonId?: string;
  limit?: number;
  language?: SearchLanguage;
  wholeWord?: boolean;
  locale?: Language;
};

/**
 * Every mounted textbook behind one reader. A record resolves in the book its
 * ID names, never by lesson number alone, because lesson numbers repeat.
 */
export function createLibrary(repositories: readonly CorpusRepository[]) {
  if (!repositories.length) throw new Error("No textbook is mounted");
  const byBook = new Map(repositories.map((repository) => [repository.book.id, repository]));

  function repositoryOf(id: string): CorpusRepository | null {
    const book = bookIdOf(id);
    return (book && byBook.get(book)) ?? null;
  }
  async function getLesson(lessonId: string, locale: Language = "en") {
    const number = lessonNumberOf(lessonId);
    return number === null ? null : ((await repositoryOf(lessonId)?.getLesson(number, locale)) ?? null);
  }
  async function getItem(id: string, locale: Language = "en") {
    return (await repositoryOf(id)?.getItem(id, locale)) ?? null;
  }
  async function getAppendix(id: string, locale: Language = "en") {
    return (await repositoryOf(id)?.getAppendix(id, locale)) ?? null;
  }
  async function listLessons(locale: Language = "en") {
    return (await Promise.all(repositories.map((repository) => repository.listLessons(locale)))).flat();
  }

  /** Results of every book, in book and lesson order. When they pass the limit,
   * each kind and book gets an equal share, so one book cannot crowd out the rest. */
  async function search({
    scope,
    query,
    lessonId,
    limit = 30,
    language = "all",
    wholeWord = false,
    locale = "en",
  }: LibrarySearch) {
    const bounded = Math.min(50, Math.max(1, limit));
    const lessonNumber = lessonId === undefined ? undefined : (lessonNumberOf(lessonId) ?? undefined);
    const owner = lessonId === undefined ? null : repositoryOf(lessonId);
    const searched = lessonId === undefined ? repositories : owner && lessonNumber ? [owner] : [];
    const kinds: readonly IndexKind[] = scope === "all" ? SEARCH_KINDS : [scope];
    const groups = await Promise.all(
      kinds.flatMap((kind) =>
        searched.map(async (repository) => {
          const entries = await repository.search(kind, query, lessonNumber, bounded, language, wholeWord, locale);
          return (entries as IndexEntry[]).map((entry) => (scope === "all" ? { ...entry, index_type: kind } : entry));
        }),
      ),
    );
    const merged: IndexEntry[] = [];
    for (let position = 0; merged.length < bounded; position++) {
      let added = false;
      for (const entries of groups)
        if (position < entries.length && merged.length < bounded) {
          merged.push(entries[position]);
          added = true;
        }
      if (!added) break;
    }
    return merged.sort((a, b) => lessonRank(a.id) - lessonRank(b.id) || a.id.localeCompare(b.id));
  }

  /** Every practice character once, with its source words from all books. */
  async function listCharacters(locale: Language = "en") {
    const lists = await Promise.all(repositories.map((repository) => repository.listCharacters(locale)));
    const byCharacter = new Map<string, (typeof lists)[number][number]>();
    for (const entry of lists.flat()) {
      const existing = byCharacter.get(entry.character);
      byCharacter.set(
        entry.character,
        existing ? { ...existing, sources: [...existing.sources, ...entry.sources] } : entry,
      );
    }
    return [...byCharacter.values()];
  }
  async function index(kind: IndexKind, locale: Language = "en") {
    return (await Promise.all(repositories.map((repository) => repository.index(kind, locale)))).flat();
  }

  return {
    repositories,
    repositoryOf,
    getLesson,
    getItem,
    getAppendix,
    listLessons,
    search,
    listCharacters,
    index,
    // Every repository of one library reads the same corpus revision.
    envelope: repositories[0].envelope,
  };
}

export type CorpusLibrary = ReturnType<typeof createLibrary>;
