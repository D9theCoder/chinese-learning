import "server-only";
import type { Language } from "@/lib/i18n";
import { hskLevelOf } from "@/lib/lessons/books";
import { copybookLessons, type CopybookLevel } from "./copybook";
import type { createLibrary } from "./library";

type Library = ReturnType<typeof createLibrary>;
const pages = new WeakMap<object, Map<Language, Promise<CopybookLevel>>>();

/** Home's copybook, one page per HSK level. Each repository is an immutable snapshot, so its page is built once. */
export function listCopybook(library: Library, language: Language): Promise<CopybookLevel[]> {
  return Promise.all(
    library.repositories.map((repository) => {
      const byLanguage = pages.get(repository) ?? new Map<Language, Promise<CopybookLevel>>();
      pages.set(repository, byLanguage);
      const cached = byLanguage.get(language);
      if (cached) return cached;
      const page = Promise.all(repository.book.lessons.map(({ lesson_number }) => repository.getLesson(lesson_number, language))).then(
        (lessons) => ({
          level: hskLevelOf(repository.book.id) ?? 0,
          lessons: copybookLessons(lessons.filter((lesson) => lesson !== null)),
        }),
      );
      byLanguage.set(language, page);
      page.catch(() => byLanguage.delete(language));
      return page;
    }),
  );
}
