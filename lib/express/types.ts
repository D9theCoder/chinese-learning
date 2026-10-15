import type { SourceObject } from "@/lib/corpus/content";

export const grammarCategories = ["word", "phrase", "sentence"] as const;
export type GrammarCategory = (typeof grammarCategories)[number];
export const categoryLabels: Record<GrammarCategory, string> = {
  word: "Word grammar", phrase: "Phrase grammar", sentence: "Sentence grammar",
};
export type Course = {
  id: string; level: number; title: string; status: "published" | "upcoming";
  bookIds: string[]; alignment: "unverified"; coverage: string;
};
export type GrammarAssignment = {
  bookId: string; pointId: string; category: GrammarCategory;
  status: "reviewed"; rationale: string;
};
export type TopicReference = { bookId: string; itemId: string; contextIds?: string[]; rationale: string };
export type Topic = {
  id: string; courseId: string; title: string; description: string; order: number;
  status: "published" | "draft"; targetCount?: number; entries: TopicReference[];
};
export type Locator = {
  bookId: string; lessonId: string; lessonNumber: number; sectionId: string;
  sectionOrder: number; itemId: string; kind: "word" | "grammar" | "sentence"; order: number;
};
export type ExpressCatalog = {
  version: 1; corpus_revision: string; express_revision: string;
  app_inputs: Record<string, string>;
  books: { id: string; chapters: { lessonNumber: number; lessonId: string; wordCount: number }[] }[];
  records: Locator[]; courses: Course[]; grammar: GrammarAssignment[]; topics: Topic[];
  coverage: { words: number; grammar: number; unclassified: number };
};
export type Chapter = { bookId: string; lessonNumber: number; lessonId: string; title: SourceObject; wordCount: number };
export type ExpressOverview = {
  books: { id: string; title: string; chapters: Chapter[] }[];
  categories: { id: GrammarCategory; title: string; count: number }[];
  courses: (Course & { topicCount: number; entryCount: number })[];
  coverage: ExpressCatalog["coverage"];
};
export type LearningEntry = {
  locator: Locator; record: SourceObject; group: string; source: SourceObject;
  verification: SourceObject; sourceHref: string | null;
  english: { text: string | null; provenance: "source" | "learning_aid" | "unavailable" };
  aids: Record<string, string>; context?: LearningEntry[];
};
export type BrowsePage = { entries: LearningEntry[]; next_cursor: string | null; available: number };
export type ExpressEnvelope<T> = {
  corpus_revision: string; express_revision: string; content_sha256: string;
  data: T; coverage: Record<string, unknown>;
};
