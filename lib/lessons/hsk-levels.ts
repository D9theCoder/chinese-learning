import type { BookMetadata } from "@/lib/corpus/book.generated";
import type { LessonSummary } from "@/lib/corpus/repository";
import planetsFile from "@/lib/express/world/planets.json";
import { buildPlanets } from "@/lib/express/world/planets";
import type { BookShape, PlanetConfig } from "@/lib/express/world/types";
import { hskLevelOf } from "./books";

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

const inLessonOrder = (book: MountedLessonBook): MountedLessonBook => ({
  ...book,
  lessons: [...book.lessons].sort((a, b) => a.lesson_number - b.lesson_number),
});

/**
 * Group mounted textbook lessons under configured HSK levels using the shared
 * planet loader (`buildPlanets`), preserving HSK order without inventing
 * content for locked levels. "published" here means the level has lessons to
 * read; it says nothing about its Express planet.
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
      // A textbook is readable before its Express planet is published.
      const reading = mountedBooks.filter((book) => hskLevelOf(book.id) === planet.hskLevel);
      if (reading.length)
        return { id: planet.id, hskLevel: planet.hskLevel, status: "published", books: reading.map(inLessonOrder) };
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
      return inLessonOrder(book);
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
