import type { Language } from "@/lib/i18n";
import { bookIdOf, lessonNumberOf } from "./ids";
import type { createRepository } from "./repository";
import { searchBooks, searchPrepared, type BookDocuments, type SearchRequest } from "./search-index";
import { SEARCH_KINDS, type IndexKind } from "./search-options";

export type CorpusRepository = Awaited<ReturnType<typeof createRepository>>;

export type LibrarySearch = SearchRequest & { locale?: Language };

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

  async function search({ locale = "en", ...request }: LibrarySearch) {
    const prepared = new Map(
      await Promise.all(
        repositories.flatMap((repository) =>
          SEARCH_KINDS.map(async (kind) => [`${repository.book.id}:${kind}`, await repository.searchIndex(kind, locale)] as const),
        ),
      ),
    );
    return searchBooks(repositories.map(({ book }) => book.id), request, (bookId, kind, query, options) =>
      searchPrepared(prepared.get(`${bookId}:${kind}`) ?? [], kind, query, options),
    );
  }
  /** Every book's search documents, for a browser that searches on its own. */
  async function searchDocuments(locale: Language = "en"): Promise<BookDocuments[]> {
    return Promise.all(
      repositories.map(async (repository) => {
        const [vocabulary, grammar, sentences] = await Promise.all(SEARCH_KINDS.map((kind) => repository.searchDocuments(kind, locale)));
        return { bookId: repository.book.id, documents: { vocabulary, grammar, sentences } };
      }),
    );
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
    searchDocuments,
    listCharacters,
    index,
    // Every repository of one library reads the same corpus revision.
    envelope: repositories[0].envelope,
  };
}

export type CorpusLibrary = ReturnType<typeof createLibrary>;
