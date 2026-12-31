import type { Language } from "@/lib/i18n";
import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";

/**
 * Textbook content the app does not show. The canonical corpus, IDs and
 * indexes stay untouched; the learning surfaces (Lessons reader, Express
 * runner, progress counts, flagged lookups) read lessons through
 * `withoutHiddenContent`, so hidden items never reach them.
 */

type HiddenReason = "tone-drill" | "pair-work" | "group-work" | "no-content";

/**
 * Whole exercises, keyed by canonical exercise ID.
 *
 * The three `pe02` records are printed exercise 2 of the phonetics exercises
 * (the four-tone chant, track 1-2). They hold only a prompt and `tone_drills`,
 * so the whole exercise goes. Printed numbers are not renumbered.
 */
export const HIDDEN_EXERCISES: Readonly<Record<string, HiddenReason>> = {
  "dc2-ec1-l01-pe02": "tone-drill",
  "dc2-ec1-l02-pe02": "tone-drill",
  "dc2-ec1-l03-pe02": "tone-drill",
  // "Dialogue practice": every sub-activity is done with a partner.
  "dc2-ec1-l04-ex07": "pair-work",
};

type ActivityList = "activities" | "drills";

type HiddenActivityRule = {
  /** Remove the whole section (its single direct example or instructions). */
  all?: true;
  /** Zero-based positions in the source `activities` / `drills` lists. */
  activities?: readonly number[];
  drills?: readonly number[];
  reason: HiddenReason;
};

/**
 * The textbook's "in-class activity" sections. Activities carry no IDs, so
 * items are keyed by section ID plus their position in the source list.
 * Sections absent from this table keep every item. A section that keeps any
 * item is shown as ordinary practice (see `practiceTitle`).
 */
export const HIDDEN_ACTIVITIES: Readonly<Record<string, HiddenActivityRule>> = {
  "dc2-ec1-l01-s11": { all: true, reason: "pair-work" },
  "dc2-ec1-l02-s11": { all: true, reason: "pair-work" },
  "dc2-ec1-l03-s11": { activities: [0, 1], reason: "pair-work" },
  "dc2-ec1-l05-s11": { all: true, reason: "pair-work" },
  "dc2-ec1-l07-s11": { drills: [0], reason: "pair-work" },
  "dc2-ec1-l08-s11": { drills: [0, 1], reason: "pair-work" },
  "dc2-ec1-l09-s11": { all: true, reason: "no-content" },
  "dc2-ec1-l10-s10": { all: true, reason: "group-work" },
  "dc2-ec1-l11-s09": { all: true, reason: "pair-work" },
  "dc2-ec1-l13-s09": { drills: [1], reason: "pair-work" },
  "dc2-ec1-l14-s09": { drills: [1], reason: "pair-work" },
  "dc2-ec1-l15-s09": { all: true, reason: "group-work" },
};

const PRACTICE_TITLES: Record<Language, { en: string; zh: string }> = {
  en: { en: "Practice", zh: "练习" },
  id: { en: "Latihan", zh: "练习" },
};

/** Neutral heading for a kept activity section; the book's heading says "In-Class Activity". */
export function practiceTitle(language: Language): { en: string; zh: string } {
  return PRACTICE_TITLES[language];
}

/** Whether a canonical section ID belongs to a section this module removes whole. */
export function isHiddenSectionId(id: string): boolean {
  return Object.hasOwn(HIDDEN_ACTIVITIES, id) && HIDDEN_ACTIVITIES[id].all === true;
}

/** The sections of a lesson marked as studied, hidden ones left out. */
export function studiedSectionCount(lessonId: string, completedSectionIds: readonly string[] = []): number {
  return completedSectionIds.filter((id) => id.startsWith(`${lessonId}-s`) && !isHiddenSectionId(id)).length;
}

/** Plain-text name for a section type, used only when a section has no title. */
export function sectionTypeLabel(type: Section["type"]): string {
  return type === "classroom_activity" ? "practice" : type.replaceAll("_", " ");
}

function filterActivities(section: Section, rule: HiddenActivityRule, language: Language): Section | null {
  if (rule.all) return null;
  const content = { ...section.content };
  for (const key of ["activities", "drills"] as const satisfies readonly ActivityList[]) {
    const list = content[key];
    const hidden = rule[key];
    if (!Array.isArray(list) || !hidden?.length) continue;
    const kept = list.filter((_, index) => !hidden.includes(index));
    if (kept.length) content[key] = kept;
    else delete content[key];
  }
  const remains = Object.values(content).some((value) =>
    Array.isArray(value) ? value.length > 0 : value !== undefined,
  );
  if (!remains) return null;
  return { ...section, title: { ...section.title, ...practiceTitle(language) }, content };
}

function retitlePractice(section: Section, language: Language): Section {
  return { ...section, title: { ...section.title, ...practiceTitle(language) } };
}

function filterExercises(section: Section): Section {
  const exercises = section.content.exercises;
  if (!Array.isArray(exercises)) return section;
  const kept = exercises.filter(
    (exercise) =>
      !(
        exercise &&
        typeof exercise === "object" &&
        typeof (exercise as { id?: unknown }).id === "string" &&
        Object.hasOwn(HIDDEN_EXERCISES, (exercise as { id: string }).id)
      ),
  );
  if (kept.length === exercises.length) return section;
  return { ...section, content: { ...section.content, exercises: kept } };
}

/**
 * Returns a copy of the lesson without hidden exercises and activities.
 * Never mutates the (frozen, cached) source lesson.
 */
export function withoutHiddenContent(lesson: LessonCorpus, language: Language = "en"): LessonCorpus {
  const sections: Section[] = [];
  for (const source of lesson.sections) {
    let section: Section | null = source;
    if (source.type === "classroom_activity") {
      const rule = Object.hasOwn(HIDDEN_ACTIVITIES, source.id) ? HIDDEN_ACTIVITIES[source.id] : undefined;
      section = rule ? filterActivities(source, rule, language) : retitlePractice(source, language);
    } else if (source.type === "phonetics" || source.type === "exercise") {
      section = filterExercises(source);
    }
    if (section) sections.push(section);
  }
  return { ...lesson, sections };
}
