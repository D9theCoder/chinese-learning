import type { SourceObject } from "@/lib/corpus/content";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import type { LessonLearningPlan } from "@/lib/lessons/curation";
import type { LearningTranslations } from "@/lib/learning/translations";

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
export type ExpressLessonSummary = {
  bookId: string;
  lessonNumber: number;
  lessonId: string;
  title: SourceObject;
  coreSectionIds: string[];
  optionalSectionIds: string[];
  wordCount: number;
  exerciseCount: number;
  grammarCount: number;
};
export type ExpressLessonsList = {
  bookId: string;
  bookTitle: string;
  lessons: ExpressLessonSummary[];
};
export type ExpressLessonDetail = {
  bookId: string;
  lesson: LessonCorpus;
  plan: LessonLearningPlan;
  translations: LearningTranslations;
  revision: string;
  sourceLinks: Record<string, string>;
};
export type GrammarIndexPoint = {
  bookId: string;
  pointId: string;
  category: GrammarCategory;
  pattern: string;
  gloss: string | null;
  glossProvenance: "source" | "learning_aid" | "unavailable";
  lessonNumber: number;
  lessonId: string;
  sectionId: string;
  rationale: string;
  sourceHref: string | null;
};
export type GrammarIndexResponse = {
  bookId: string;
  groups: { id: GrammarCategory; title: string; points: GrammarIndexPoint[] }[];
  unclassified: number;
};
export type LearningEntry = {
  locator: Locator; record: SourceObject; group: string; source: SourceObject;
  verification: SourceObject; sourceHref: string | null;
  english: { text: string | null; provenance: "source" | "learning_aid" | "unavailable" };
  aids: Record<string, string>; context?: LearningEntry[];
};
export type BrowsePage = { entries: LearningEntry[]; next_cursor: string | null; available: number };
export type ExpressEnvelope<T> = {
  corpus_revision: string; express_revision: string;
  data: T; coverage: Record<string, unknown>;
};
