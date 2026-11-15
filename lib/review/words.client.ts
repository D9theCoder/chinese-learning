"use client";
import { expressUrl } from "@/lib/express/routes";
import type { ExpressOverview } from "@/lib/express/types";

export type Chapter = { bookId: string; lessonId: string; lessonNumber: number; wordCount: number; title?: { zh?: string; en?: string } };
export type Word = { id: string; hanzi: string; pinyin?: string; meaning?: string };
export type Overview = { corpus_revision: string; data: { books: { id: string; chapters: Chapter[] }[]; courses?: ExpressOverview["courses"] } };
type WordsPage = {
  corpus_revision: string;
  data: {
    entries: { record: { id: string; hanzi?: string; pinyin?: string | null; group?: string }; english?: { text?: string } | null }[];
    next_cursor: string | null;
  };
};

export async function json<T>(url: string) {
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(String(response.status));
  return (await response.json()) as T;
}

/** Every drillable word of one chapter, in source order. Proper names stay out. */
export async function chapterWords(chapter: Chapter) {
  const words: Word[] = [];
  let revision = "";
  let after: string | null = null;
  do {
    const params = new URLSearchParams({ book: chapter.bookId, lesson: String(chapter.lessonNumber), limit: "100" });
    if (after) params.set("after", after);
    const page: WordsPage = await json<WordsPage>(expressUrl({ kind: "words" }, params));
    revision = page.corpus_revision;
    for (const entry of page.data.entries) {
      const record = entry.record;
      if (!record.hanzi || record.group === "proper_name") continue;
      words.push({
        id: record.id,
        hanzi: record.hanzi,
        pinyin: record.pinyin ?? undefined,
        meaning: entry.english?.text ?? undefined,
      });
    }
    after = page.data.next_cursor;
  } while (after);
  return { words, revision };
}
