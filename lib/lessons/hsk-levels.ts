import type { BookMetadata } from "@/lib/corpus/book.generated";
import type { LessonSummary } from "@/lib/corpus/repository";
import planetsFile from "@/lib/express/world/planets.json";
import { buildPlanets } from "@/lib/express/world/planets";
import type { BookShape, PlanetConfig } from "@/lib/express/world/types";

export type LessonBookAppendix = Pick<BookMetadata["appendices"][number], "id" | "title" | "completeness">;

export type MountedLessonBook = {
  id: string;
  title: {
    en: string;
    zh?: string;
    pinyin?: string;
  };
  lessons: LessonSummary[];
  appendices?: LessonBookAppendix[];
};

export type LessonLevelGroup =
  | {
      id: string;
      hskLevel: number;
      status: "published";
      books: MountedLessonBook[];
    }
  | {
      id: string;
      hskLevel: number;
      status: "locked";
      books: [];
    };

/**
 * Group mounted textbook lessons under configured HSK levels using the shared
 * planet loader (`buildPlanets`), preserving HSK order without inventing
 * content for locked levels.
 */
export function buildLessonLevels(
  mountedBooks: readonly MountedLessonBook[],
  configs: readonly PlanetConfig[] = planetsFile.planets as PlanetConfig[],
): LessonLevelGroup[] {
  const booksById = new Map(mountedBooks.map((book) => [book.id, book]));
  const shapes: BookShape[] = mountedBooks.map((book) => ({
    id: book.id,
    chapters: book.lessons.map((lesson) => ({
      lessonNumber: lesson.lesson_number,
      lessonId: lesson.id,
    })),
  }));

  return buildPlanets(configs, shapes).map((planet) => {
    if (planet.status !== "published") {
      return {
        id: planet.id,
        hskLevel: planet.hskLevel,
        status: "locked",
        books: [],
      };
    }

    const books = planet.bookIds.map((bookId) => {
      const book = booksById.get(bookId);
      if (!book) {
        throw new Error(`Planet ${planet.id} references unmounted book ${bookId}`);
      }
      return {
        ...book,
        lessons: [...book.lessons].sort((a, b) => a.lesson_number - b.lesson_number),
      };
    });

    return {
      id: planet.id,
      hskLevel: planet.hskLevel,
      status: "published",
      books,
    };
  });
}

/** All lessons belonging to published HSK levels, in canonical display order. */
export function flattenPublishedLessons(levels: readonly LessonLevelGroup[]): LessonSummary[] {
  return levels.flatMap((level) =>
    level.status === "published" ? level.books.flatMap((book) => book.lessons) : [],
  );
}
