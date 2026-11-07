import { records, type SourceObject } from "@/lib/corpus/content";
import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";

export type LearningSection = {
  section: Section;
  referenceEntries?: SourceObject[];
  optionalExercises?: SourceObject[];
  note?: string;
  excludedCount: number;
};

export type LessonLearningPlan = {
  core: LearningSection[];
  optional: LearningSection[];
  unavailable: { sectionId: string; title: string; reason: string }[];
  excludedItems: number;
};

const READING_ONLY_NOTE =
  "Optional reading-only pronunciation practice. The source audio is not included, so this is not listening practice.";
const CORRUPT_EXAMPLE_NOTE =
  "The corrupted example in exercise 5 is omitted; the remaining source exercise is retained.";
const EXERCISE_INPUT_KEYS = [
  "items",
  "answers",
  "scoring",
  "lines",
  "turns",
  "pairs",
  "contrasts",
  "tone_drills",
  "words",
  "groups",
  "pinyin_list",
  "hanzi_list",
  "options",
  "choices",
  "rows",
  "table_columns",
  "sub_activities",
  "questions",
  "example",
  "examples",
  "model",
  "model_a",
  "model_b",
] as const;
const CLASSROOM_INPUT_KEYS = [
  "items",
  "drills",
  "famous_people",
  "example",
  "model",
  "model_a",
  "model_b",
  "pattern",
  "pattern_a",
  "pattern_b",
  "third_person_a",
  "third_person_b",
  "follow_up_a",
  "follow_up_b",
  "follow_up_pattern_b",
  "prompt",
  "prompt_a",
  "prompt_b",
] as const;

function isObject(value: unknown): value is SourceObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}


function hasValue(value: unknown): boolean {
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(hasValue);
  if (isObject(value)) return Object.values(value).some(hasValue);
  return false;
}

function hasAnyValue(record: SourceObject, keys: readonly string[]): boolean {
  return keys.some((key) => hasValue(record[key]));
}


function addUnavailable(
  plan: LessonLearningPlan,
  section: Section,
  reason: string,
): void {
  plan.unavailable.push({
    sectionId: section.id,
    title: section.title?.en ?? section.title?.zh ?? section.id,
    reason,
  });
}

function definitionNamesPerson(entry: SourceObject): boolean {
  const definitions = isObject(entry.definitions) ? entry.definitions : {};
  const english = typeof definitions.en === "string" ? definitions.en : "";
  return /\bname of (?:a|an)\b.*\b(?:student|teacher|person|non-Chinese)\b/i.test(
    english,
  );
}

function isSupplementary(section: Section): boolean {
  const entries = records(section.content.entries);
  return (
    entries.some((entry) => entry.group === "supplementary") ||
    /supplementary|补充/.test(
      `${section.title?.en ?? ""} ${section.title?.zh ?? ""}`,
    )
  );
}

function addVocabulary(
  plan: LessonLearningPlan,
  section: Section,
  lessonId: string,
): void {
  const supplementary = isSupplementary(section);
  const measureWords =
    lessonId === "dc2-ec1-l06" && section.id === "dc2-ec1-l06-s10";
  const copy = structuredClone(section);
  const sourceEntries = records(copy.content.entries);
  const movedNames =
    supplementary || measureWords
      ? []
      : sourceEntries.filter(definitionNamesPerson);
  const keptEntries = movedNames.length
    ? sourceEntries.filter((entry) => !definitionNamesPerson(entry))
    : sourceEntries;
  copy.content.entries = keptEntries;
  const learningSection: LearningSection = {
    section: copy,
    excludedCount: 0,
  };

  if (movedNames.length) learningSection.referenceEntries = movedNames;
  if (measureWords) {
    plan.core.push(learningSection);
  } else if (supplementary) {
    plan.optional.push(learningSection);
  } else if (keptEntries.length) {
    plan.core.push(learningSection);
  } else if (movedNames.length) {
    plan.optional.push(learningSection);
  } else {
    addUnavailable(
      plan,
      section,
      "No vocabulary entries are supplied in this source section.",
    );
    plan.excludedItems += 1;
  }
}

function promptText(record: SourceObject): string {
  const pending: unknown[] = [record];
  const parts: string[] = [];
  while (pending.length) {
    const value = pending.pop();
    if (typeof value === "string") parts.push(value);
    else if (Array.isArray(value)) pending.push(...value);
    else if (isObject(value)) pending.push(...Object.values(value));
  }
  return parts.join(" ");
}

function isPersonalSoloPrompt(record: SourceObject): boolean {
  return (
    ["speaking", "writing", "other"].includes(String(record.exercise_type)) &&
    /你|\b(?:you|your|yourself|my)\b/i.test(promptText(record))
  );
}

function needsMissingAudio(record: SourceObject): boolean {
  return /听|\blisten\b/i.test(promptText(record));
}

function isImageDependent(record: SourceObject): boolean {
  return /看图|图片|根据.{0,8}图|\b(?:look at|according to) (?:the )?pictures?\b/i.test(
    promptText(record),
  );
}

function isExternalLookup(record: SourceObject): boolean {
  return /查词典|\blook up (?:in )?(?:the )?dictionary\b/i.test(promptText(record));
}

function exerciseHasInput(record: SourceObject): boolean {
  return hasAnyValue(record, EXERCISE_INPUT_KEYS);
}

function exerciseHasKeys(record: SourceObject): boolean {
  const items = Array.isArray(record.items) ? record.items : [];
  return items.some(
    (item) =>
      isObject(item) &&
      ["answers", "blanks", "answer_orders"].some((key) =>
        hasValue(item[key]),
      ),
  );
}

function classifyExercise(
  record: SourceObject,
): "core" | "optional" | "unavailable" {
  const scoring = isObject(record.scoring) ? record.scoring : {};
  if (scoring.mode === "self_rated" || scoring.mode === "none") return "optional";
  if (record.exercise_type === "speaking" && !exerciseHasKeys(record))
    return "optional";
  if (isImageDependent(record) || needsMissingAudio(record)) return "unavailable";
  if (
    record.exercise_type === "writing" ||
    record.exercise_type === "other"
  )
    return "optional";
  if (isExternalLookup(record) || isPersonalSoloPrompt(record)) return "optional";
  if (!exerciseHasInput(record)) return "unavailable";
  return "core";
}

function addExerciseSection(
  plan: LessonLearningPlan,
  section: Section,
): void {
  const sourceExercises = section.content.exercises;
  const rawExercises = Array.isArray(sourceExercises) ? sourceExercises : [];
  const exercises = records(sourceExercises);
  const core: SourceObject[] = [];
  const optional: SourceObject[] = [];
  let withheld = rawExercises.length - exercises.length;
  let unavailableAudio = false;
  let unavailableInput = rawExercises.length !== exercises.length;
  let removedCorruptExample = false;

  for (const sourceExercise of exercises) {
    const classification = classifyExercise(sourceExercise);
    if (classification === "unavailable") {
      withheld += 1;
      unavailableAudio ||= needsMissingAudio(sourceExercise);
      unavailableInput ||=
        isImageDependent(sourceExercise) ||
        isExternalLookup(sourceExercise) ||
        !exerciseHasInput(sourceExercise);
      continue;
    }

    const exercise = structuredClone(sourceExercise);
    if (
      section.id === "dc2-ec1-l04-s13" &&
      exercise.id === "dc2-ec1-l04-ex05" &&
      Object.hasOwn(exercise, "example")
    ) {
      delete exercise.example;
      removedCorruptExample = true;
    }
    (classification === "core" ? core : optional).push(exercise);
  }

  if (removedCorruptExample) withheld += 1;
  const sectionNote = removedCorruptExample ? CORRUPT_EXAMPLE_NOTE : undefined;
  if (core.length) {
    const copy = structuredClone(section);
    copy.content.exercises = core;
    plan.core.push({
      section: copy,
      optionalExercises: optional.length ? optional : undefined,
      note: sectionNote,
      excludedCount: withheld,
    });
  } else if (optional.length) {
    const copy = structuredClone(section);
    copy.content.exercises = optional;
    plan.optional.push({ section: copy, note: sectionNote, excludedCount: withheld });
  }
  plan.excludedItems += withheld;

  if (withheld > Number(removedCorruptExample)) {
    const reasons = [
      unavailableAudio
        ? "Audio-dependent exercises are withheld because the source audio is not included."
        : "",
      unavailableInput
        ? "Other exercises are withheld because their required source questions, examples, images, or items are not supplied."
        : "",
    ].filter(Boolean);
    addUnavailable(plan, section, reasons.join(" "));
  }
  if (!core.length && !optional.length && withheld === 0) {
    plan.excludedItems += 1;
    addUnavailable(
      plan,
      section,
      "No complete exercise items are supplied in this source section.",
    );
  }
}

function hasReadablePronunciationData(record: SourceObject): boolean {
  if (
    ["contrasts", "groups", "pairs", "words", "tone_drills"].some((key) =>
      hasValue(record[key]),
    )
  )
    return true;
  const items = record.items;
  if (!Array.isArray(items)) return false;
  return items.some(
    (item) =>
      typeof item === "string" &&
      (/\s[—–]\s/.test(item) || /:\s*[a-züǖǘǚǜ]/i.test(item)),
  );
}

function addPhoneticsSection(plan: LessonLearningPlan, section: Section): void {
  const exercises = records(section.content.exercises);
  const rawExercises = Array.isArray(section.content.exercises)
    ? section.content.exercises
    : [];
  const notes = records(section.content.notes);
  const rules = records(section.content.rules);
  const isReference = notes.length > 0 || rules.length > 0;
  if (isReference) {
    plan.core.push({ section: structuredClone(section), excludedCount: 0 });
    return;
  }

  const audio = isObject(section.content.audio) ? section.content.audio : {};
  const audioUnavailable = audio.available !== true;
  const printedExercises: SourceObject[] = [];
  let withheld = rawExercises.length - exercises.length;
  let audioWithheld = false;
  let inputWithheld = false;

  for (const exercise of exercises) {
    const audioDependent = needsMissingAudio(exercise) && audioUnavailable;
    if (!exerciseHasInput(exercise)) {
      withheld += 1;
      inputWithheld = true;
      audioWithheld ||= audioDependent;
      continue;
    }
    if (audioDependent && !hasReadablePronunciationData(exercise)) {
      withheld += 1;
      audioWithheld = true;
      continue;
    }
    printedExercises.push(structuredClone(exercise));
  }

  if (printedExercises.length) {
    const copy = structuredClone(section);
    copy.content.exercises = printedExercises;
    plan.optional.push({
      section: copy,
      note: READING_ONLY_NOTE,
      excludedCount: withheld,
    });
  }
  plan.excludedItems += withheld;

  if (withheld) {
    const reasons = [
      audioWithheld
        ? "Audio-dependent exercises are withheld because the source audio is not included."
        : "",
      inputWithheld
        ? "Exercises without supplied printable material are withheld because their required inputs are missing."
        : "",
    ].filter(Boolean);
    addUnavailable(
      plan,
      section,
      reasons.length
        ? reasons.join(" ")
        : "The source exercise material is not available as a complete task.",
    );
  } else if (!printedExercises.length) {
    plan.excludedItems += 1;
    addUnavailable(
      plan,
      section,
      "No pronunciation notes, rules, or printable exercise material are supplied in this source section.",
    );
  }
}

function classroomRecordIsUsable(record: SourceObject): boolean {
  if (hasAnyValue(record, CLASSROOM_INPUT_KEYS)) return true;
  const prompt = [record.title_zh, record.title_en, record.prompt]
    .filter((value): value is string => typeof value === "string")
    .join(" ");
  return /你|\b(?:you|your)\b/i.test(prompt) && /[?？]|请|please/i.test(prompt);
}

function addClassroomSection(plan: LessonLearningPlan, section: Section): void {
  const copy = structuredClone(section);
  let removed = 0;
  for (const key of ["activities", "drills"] as const) {
    const value = copy.content[key];
    if (!Array.isArray(value)) continue;
    const kept = value.filter(classroomRecordIsUsable);
    removed += value.length - kept.length;
    if (kept.length) copy.content[key] = kept;
    else delete copy.content[key];
  }

  const directExample = hasAnyValue(copy.content, CLASSROOM_INPUT_KEYS);
  const hasActivityArray =
    records(copy.content.activities).length > 0 || records(copy.content.drills).length > 0;
  const retained = directExample || hasActivityArray;
  if (retained) {
    plan.optional.push({ section: copy, excludedCount: removed });
  }
  plan.excludedItems += removed;

  if (removed) {
    addUnavailable(
      plan,
      section,
      "Classroom-only activity items are withheld because no solo-usable models or items are supplied for them.",
    );
  }
  if (!retained && !removed) {
    plan.excludedItems += 1;
    addUnavailable(
      plan,
      section,
      "This classroom activity contains instructions only; it has no supplied solo-usable model or items.",
    );
  }
}

function addOtherOptional(plan: LessonLearningPlan, section: Section): void {
  if (Object.values(section.content).some(hasValue)) {
    plan.optional.push({ section: structuredClone(section), excludedCount: 0 });
  } else {
    plan.excludedItems += 1;
    addUnavailable(
      plan,
      section,
      "No usable expression or reference content is supplied in this source section.",
    );
  }
}

export function buildLearningPlan(lesson: LessonCorpus): LessonLearningPlan {
  const plan: LessonLearningPlan = {
    core: [],
    optional: [],
    unavailable: [],
    excludedItems: 0,
  };

  for (const section of lesson.sections) {
    switch (section.type) {
      case "vocabulary":
        addVocabulary(plan, section, lesson.id);
        break;
      case "text":
      case "grammar":
        plan.core.push({ section: structuredClone(section), excludedCount: 0 });
        break;
      case "phonetics":
        addPhoneticsSection(plan, section);
        break;
      case "exercise":
        addExerciseSection(plan, section);
        break;
      case "classroom_activity":
        addClassroomSection(plan, section);
        break;
      case "character_writing":
      case "summary":
      case "other":
        addOtherOptional(plan, section);
        break;
    }
  }

  return plan;
}
