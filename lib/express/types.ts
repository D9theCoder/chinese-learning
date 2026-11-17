import type { SourceObject } from "@/lib/corpus/content";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import type { LessonLearningPlan } from "@/lib/lessons/curation";
import type { LearningTranslations } from "@/lib/learning/translations";

export const grammarCategories = ["word", "phrase", "sentence"] as const;
export type GrammarCategory = (typeof grammarCategories)[number];
export const categoryLabels: Record<GrammarCategory, string> = {
  word: "Word grammar", phrase: "Phrase grammar", sentence: "Sentence grammar",
};
export type GrammarAssignment = {
  bookId: string; pointId: string; category: GrammarCategory;
  status: "reviewed"; rationale: string;
};
export type Locator = {
  bookId: string; lessonId: string; lessonNumber: number; sectionId: string;
  sectionOrder: number; itemId: string; kind: "word" | "grammar" | "sentence"; order: number;
};
export type ExpressCatalog = {
  version: 1; corpus_revision: string; express_revision: string;
  app_inputs: Record<string, string>;
  books: { id: string; chapters: { lessonNumber: number; lessonId: string; wordCount: number }[] }[];
  records: Locator[]; grammar: GrammarAssignment[];
  coverage: { words: number; grammar: number; unclassified: number };
};
export type Chapter = { bookId: string; lessonNumber: number; lessonId: string; title: SourceObject; wordCount: number };
export type ExpressOverview = {
  books: { id: string; title: string; chapters: Chapter[] }[];
  categories: { id: GrammarCategory; title: string; count: number }[];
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
import type { ExpressCast } from "./world/cast.generated";
import type { RegionContent } from "./world/items";
import type { Planet, RegionRef, WorldNode } from "./world/types";

export type LearningEntry = {
  locator: Locator; record: SourceObject; group: string; source: SourceObject;
  verification: SourceObject; sourceHref: string | null;
  english: { text: string | null; provenance: "source" | "learning_aid" | "unavailable" };
  aids: Record<string, string>;
};
export type BrowsePage = { entries: LearningEntry[]; next_cursor: string | null; available: number };
export type ExpressEnvelope<T> = {
  corpus_revision: string; express_revision: string;
  data: T; coverage: Record<string, unknown>;
};

export type PlanetRegionSummary = {
  id: string;
  planetId: string;
  order: number;
  lessonNumber: number;
  lessonId: string;
  bookId: string;
  title: string | null;
  hook: string | null;
  status: "authored" | "coming-soon";
  levelCount: number;
  assessmentCount: number;
  nodes: WorldNode[];
  wordCount: number;
  grammarCount: number;
  lessonTitle: SourceObject;
  /** The planet's arrival scene, on its first region only; speakers are named from the cast. */
  arrival: { speaker: string; name: string; text: string }[] | null;
};

export type PlanetsMapResponse = {
  planets: Planet[];
  regionSummaries: Record<string, PlanetRegionSummary>;
  coverage: ExpressCatalog["coverage"];
};

export type RegionWord = {
  id: string;
  hanzi: string | null;
  pinyin: string | null;
  meaning: string | null;
  sourceHref: string | null;
  audio: "device-voice";
};

export type WorldRegionResponse = {
  planet: Pick<Planet, "id" | "hskLevel" | "title" | "status" | "artId">;
  region: RegionRef & { title: string | null; hook: string | null };
  status: "authored" | "coming-soon";
  nodes: WorldNode[];
  content: RegionContent | null;
  contentRevision: string | null;
  cast: ExpressCast["cast"][number][];
  words: Record<string, RegionWord>;
};

export type WorldWordsRegion = {
  id: string;
  planetId: string;
  order: number;
  lessonNumber: number;
  lessonId: string;
  bookId: string;
  title: string | null;
  lessonTitle: SourceObject;
  wordCount: number;
  groups: { id: string; title: string; entries: LearningEntry[] }[];
};

export type WorldWordsResponse = {
  planetId: string;
  planetTitle: string;
  regions: WorldWordsRegion[];
  totalWords: number;
};

export type WorldGrammarPoint = GrammarIndexPoint & {
  entry: LearningEntry;
  planetId: string;
  regionId: string | null;
  regionOrder: number | null;
  regionTitle: string | null;
};

export type WorldGrammarResponse = {
  bookId: string;
  planetId: string;
  planetTitle: string;
  groups: { id: GrammarCategory; title: string; points: WorldGrammarPoint[] }[];
  unclassified: number;
};

