"use client";

import { useMemo, useState } from "react";
import { partOfSpeechName } from "@/lib/corpus/part-of-speech";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { CheckIcon, ChevronRightIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HanziCells } from "@/components/ui/hanzi-cells";
import { LabeledField } from "@/components/ui/labeled-field";
import { PinyinText } from "@/components/ui/pinyin-text";
import type { ProgressCellState } from "@/components/ui/progress";
import { Seal } from "@/components/ui/seal";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StudyAlert } from "@/components/ui/study-alert";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { T } from "@/components/ui/T";
import { ExerciseRunner } from "@/components/exercises/ExerciseRunner";
import { CharacterPracticeLinks, StudyActions, WritingBadge } from "@/components/progress/StudyProgress";
import { PhoneticPronunciationNotice, PronunciationNotice, SoundButton } from "@/components/pronunciation/Pronunciation";
import { LearningTranslation } from "@/components/source/LearningTranslation";
import { SourceContent } from "@/components/source/SourceContent";
import { SourceDetails } from "@/components/source/SourceDetails";
import { characters, object, records, text, type SourceObject } from "@/lib/corpus/content";
import { hasToneMarks } from "@/lib/corpus/pinyin";
import type { Section } from "@/lib/corpus/lesson.generated";
import { sectionTypeLabel } from "@/lib/lessons/hidden-sections";
import { displayExercise, readExercise } from "@/lib/exercises/types";
import grammarAssignments from "@/lib/express/curation/grammar.json";
import { expressUrl } from "@/lib/express/routes";
import type { ExpressLessonDetail, GrammarCategory } from "@/lib/express/types";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { LearningSection } from "@/lib/lessons/curation";
import { useStudyDestination } from "@/lib/navigation/use-study-destination";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { getWordWritingStatus, useWritingProgress } from "@/lib/progress/writing";
import { StepEngine } from "./StepEngine";
import { StudyAidBubbles } from "./StudyAidBubbles";
import { ExpressLoading, Failure, PageHeading } from "./express-shared";
import { useExpressLessonProgress } from "./use-express-lesson-progress";
import { useResource } from "./use-resource";

type SectionGroup = "core" | "optional";

type LessonSectionBlock = {
  section: Section;
  group: SectionGroup;
  note?: string;
  steps: LessonStep[];
};

type LessonStep =
  | {
      kind: "vocabulary";
      id: string;
      sectionId: string;
      targetRecordId: string;
      itemIds: string[];
      entry: SourceObject;
      optionalReference?: boolean;
      isOptional?: boolean;
    }
  | {
      kind: "dialogue";
      id: string;
      sectionId: string;
      targetRecordId: string;
      itemIds: string[];
      line: SourceObject;
    }
  | {
      kind: "comprehension";
      id: string;
      sectionId: string;
      targetRecordId: string;
      itemIds: string[];
      questions: SourceObject[];
    }
  | {
      kind: "phonetics";
      id: string;
      sectionId: string;
      targetRecordId: string;
      itemIds: string[];
      value: unknown;
      field?: string;
      hasPhoneticList: boolean;
    }
  | {
      kind: "grammar";
      id: string;
      sectionId: string;
      targetRecordId: string;
      itemIds: string[];
      point: SourceObject | null;
      fallbackContent?: SourceObject;
    }
  | {
      kind: "exercise";
      id: string;
      sectionId: string;
      targetRecordId: string;
      itemIds: string[];
      exercise: SourceObject;
      isOptional?: boolean;
    }
  | {
      kind: "writing";
      id: string;
      sectionId: string;
      targetRecordId: string;
      itemIds: string[];
      content: SourceObject;
      practiceWord: string;
    }
  | {
      kind: "generic";
      id: string;
      sectionId: string;
      targetRecordId: string;
      itemIds: string[];
      value: unknown;
      field?: string;
    };

const grammarCategoryById = new Map<string, GrammarCategory>(
  (grammarAssignments as { pointId: string; category: GrammarCategory }[]).map((item) => [
    item.pointId,
    item.category,
  ]),
);

function collectNestedIds(value: unknown, out: string[]) {
  if (Array.isArray(value)) {
    value.forEach((child) => collectNestedIds(child, out));
    return;
  }
  if (!value || typeof value !== "object") return;
  const rec = value as Record<string, unknown>;
  if (typeof rec.id === "string" && rec.id) out.push(rec.id);
  Object.values(rec).forEach((child) => {
    if (child && typeof child === "object") collectNestedIds(child, out);
  });
}

function buildStepsForLearningSection(
  learningSection: LearningSection,
  includeOptionalExtras: boolean,
): LessonStep[] {
  const { section } = learningSection;
  const steps: LessonStep[] = [];

  switch (section.type) {
    case "vocabulary": {
      const entries = records(section.content.entries);
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const id = text(entry.id) ?? `${section.id}:v:${i}`;
        steps.push({
          kind: "vocabulary",
          id,
          sectionId: section.id,
          targetRecordId: text(entry.id) ?? section.id,
          itemIds: text(entry.id) ? [text(entry.id)!] : [section.id],
          entry,
        });
      }
      if (includeOptionalExtras && learningSection.referenceEntries?.length) {
        learningSection.referenceEntries.forEach((entry, i) => {
          const id = text(entry.id) ?? `${section.id}:ref:${i}`;
          steps.push({
            kind: "vocabulary",
            id,
            sectionId: section.id,
            targetRecordId: text(entry.id) ?? section.id,
            itemIds: text(entry.id) ? [text(entry.id)!] : [section.id],
            entry,
            optionalReference: true,
            isOptional: true,
          });
        });
      }
      break;
    }
    case "text": {
      const lines = records(section.content.lines);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const id = text(line.id) ?? `${section.id}:line:${i}`;
        steps.push({
          kind: "dialogue",
          id,
          sectionId: section.id,
          targetRecordId: text(line.id) ?? section.id,
          itemIds: text(line.id) ? [text(line.id)!] : [section.id],
          line,
        });
      }
      const questions = records(section.content.comprehension_questions);
      if (questions.length) {
        const qIds: string[] = [];
        collectNestedIds(questions, qIds);
        steps.push({
          kind: "comprehension",
          id: `${section.id}:comprehension`,
          sectionId: section.id,
          targetRecordId: qIds[0] ?? section.id,
          itemIds: [section.id, ...qIds],
          questions,
        });
      }
      break;
    }
    case "phonetics": {
      const notes = records(section.content.notes);
      const rules = records(section.content.rules);
      const exercises = records(section.content.exercises);
      const hasPhoneticList = notes.some(
        (note) => Array.isArray(note.initials) || Array.isArray(note.finals),
      );
      for (let i = 0; i < notes.length; i++) {
        const note = notes[i];
        const ids: string[] = [];
        collectNestedIds(note, ids);
        steps.push({
          kind: "phonetics",
          id: text(note.id) ?? `${section.id}:note:${i}`,
          sectionId: section.id,
          targetRecordId: text(note.id) ?? section.id,
          itemIds: [section.id, ...ids],
          value: note,
          hasPhoneticList,
        });
      }
      for (let i = 0; i < rules.length; i++) {
        const rule = rules[i];
        const ids: string[] = [];
        collectNestedIds(rule, ids);
        steps.push({
          kind: "phonetics",
          id: text(rule.id) ?? `${section.id}:rule:${i}`,
          sectionId: section.id,
          targetRecordId: text(rule.id) ?? section.id,
          itemIds: [section.id, ...ids],
          value: rule,
          hasPhoneticList: false,
        });
      }
      for (let i = 0; i < exercises.length; i++) {
        const ex = exercises[i];
        const ids: string[] = [];
        collectNestedIds(ex, ids);
        steps.push({
          kind: "phonetics",
          id: text(ex.id) ?? `${section.id}:pex:${i}`,
          sectionId: section.id,
          targetRecordId: text(ex.id) ?? section.id,
          itemIds: [section.id, ...ids],
          value: ex,
          hasPhoneticList: false,
        });
      }
      if (!steps.length) {
        steps.push({
          kind: "phonetics",
          id: `${section.id}:content`,
          sectionId: section.id,
          targetRecordId: section.id,
          itemIds: [section.id],
          value: section.content,
          hasPhoneticList,
        });
      }
      break;
    }
    case "grammar": {
      const points = records(section.content.points);
      if (points.length) {
        points.forEach((point, i) => {
          const ids: string[] = [];
          collectNestedIds(point, ids);
          steps.push({
            kind: "grammar",
            id: text(point.id) ?? `${section.id}:g:${i}`,
            sectionId: section.id,
            targetRecordId: text(point.id) ?? section.id,
            itemIds: [section.id, ...ids],
            point,
          });
        });
      } else {
        steps.push({
          kind: "grammar",
          id: `${section.id}:grammar`,
          sectionId: section.id,
          targetRecordId: section.id,
          itemIds: [section.id],
          point: null,
          fallbackContent: section.content,
        });
      }
      break;
    }
    case "exercise": {
      const coreCount = records(section.content.exercises).length;
      const list = [
        ...records(section.content.exercises),
        ...(includeOptionalExtras && learningSection.optionalExercises ? learningSection.optionalExercises : []),
      ];
      list.forEach((ex, i) => {
        const ids: string[] = [];
        collectNestedIds(ex, ids);
        steps.push({
          kind: "exercise",
          id: text(ex.id) ?? `${section.id}:ex:${i}`,
          sectionId: section.id,
          targetRecordId: text(ex.id) ?? section.id,
          itemIds: [section.id, ...ids],
          exercise: ex,
          isOptional: i >= coreCount,
        });
      });
      break;
    }
    case "character_writing": {
      const practiceWord = records(section.content.practice_characters)
        .map((entry) => text(entry.character) ?? "")
        .join("");
      const ids: string[] = [];
      collectNestedIds(section.content, ids);
      steps.push({
        kind: "writing",
        id: `${section.id}:writing`,
        sectionId: section.id,
        targetRecordId: section.id,
        itemIds: [section.id, ...ids],
        content: Object.fromEntries(
          Object.entries(section.content).filter(([key]) => key !== "practice_characters"),
        ),
        practiceWord,
      });
      break;
    }
    // Practice drills (the textbook's "classroom_activity" type); shown as ordinary practice.
    case "classroom_activity": {
      const activities = records(section.content.activities);
      const drills = records(section.content.drills);
      const list = [...activities, ...drills];
      if (list.length) {
        list.forEach((item, i) => {
          const ids: string[] = [];
          collectNestedIds(item, ids);
          steps.push({
            kind: "generic",
            id: text(item.id) ?? `${section.id}:act:${i}`,
            sectionId: section.id,
            targetRecordId: text(item.id) ?? section.id,
            itemIds: [section.id, ...ids],
            value: item,
          });
        });
      } else {
        steps.push({
          kind: "generic",
          id: `${section.id}:activity`,
          sectionId: section.id,
          targetRecordId: section.id,
          itemIds: [section.id],
          value: section.content,
        });
      }
      break;
    }
    case "summary":
    case "other":
    default: {
      steps.push({
        kind: "generic",
        id: `${section.id}:section`,
        sectionId: section.id,
        targetRecordId: section.id,
        itemIds: [section.id],
        value: section.content,
      });
      break;
    }
  }

  return steps;
}

function sectionLabel(section: Section, t: ReturnType<typeof useT>): string {
  const title = section.title?.en ?? section.title?.zh;
  return title ? `${section.order}. ${title}` : `${section.order}. ${t(sectionTypeLabel(section.type))}`;
}

function buildAllBlocks(plan: ExpressLessonDetail["plan"]): LessonSectionBlock[] {
  const blocks: LessonSectionBlock[] = [];
  for (const item of plan.core) {
    const steps = buildStepsForLearningSection(item, true);
    if (steps.length) {
      blocks.push({ section: item.section, group: "core", note: item.note, steps });
    }
  }
  for (const item of plan.optional) {
    const steps = buildStepsForLearningSection(item, true);
    if (steps.length) {
      blocks.push({ section: item.section, group: "optional", note: item.note, steps });
    }
  }
  return blocks;
}

function resolveInitialSelection(allBlocks: LessonSectionBlock[], itemParam: string | null) {
  if (itemParam) {
    for (const block of allBlocks) {
      const stepIdx = block.steps.findIndex(
        (step) => step.itemIds.includes(itemParam) || step.sectionId === itemParam,
      );
      if (stepIdx !== -1) {
        const matchedStep = block.steps[stepIdx];
        return {
          includeOptional:
            block.group === "optional" ||
            ("isOptional" in matchedStep && Boolean(matchedStep.isOptional)),
          sectionId: block.section.id,
          stepIndex: stepIdx,
        };
      }
    }
  }
  const firstCore = allBlocks.find((b) => b.group === "core") ?? allBlocks[0];
  return {
    includeOptional: firstCore?.group === "optional",
    sectionId: firstCore?.section.id ?? "",
    stepIndex: 0,
  };
}

/** Interactive step-by-step lesson runner inside Express Learn. */
export function ExpressLessonRunner({
  lessonNumber,
  expressVersion = "legacy",
}: {
  lessonNumber: number;
  expressVersion?: "world" | "legacy";
}) {
  const t = useT();
  const searchParams = useSearchParams();
  const itemParam = searchParams.get("item");
  const resource = useResource<ExpressLessonDetail>(
    expressUrl({ kind: "lessonDetail", lessonNumber }),
  );
  const back =
    expressVersion === "world"
      ? itemParam
        ? { href: `/lessons/${lessonNumber}`, label: t("Lesson {number}", { number: lessonNumber }) }
        : { href: "/express", label: t("Express Learn") }
      : { href: "/express/lessons", label: t("By lesson") };

  if (resource.error) {
    return (
      <>
        <PageHeading
          title={t("Lesson {number}", { number: lessonNumber })}
          back={back}
        />
        <Failure message={resource.error} retry={resource.retry} />
      </>
    );
  }
  if (!resource.value) {
    return (
      <>
        <PageHeading
          title={t("Lesson {number}", { number: lessonNumber })}
          back={back}
        />
        <ExpressLoading />
      </>
    );
  }

  return (
    <LessonRunnerLoaded
      key={`${resource.value.data.lesson.id}:${itemParam ?? ""}`}
      detail={resource.value.data}
      itemParam={itemParam}
      back={back}
    />
  );
}

function LessonRunnerLoaded({
  detail,
  itemParam,
  back,
}: {
  detail: ExpressLessonDetail;
  itemParam: string | null;
  back: { href: string; label: string };
}) {
  const t = useT();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { bookId, lesson, plan, translations, revision, sourceLinks } = detail;

  // Build full candidate index (core + optional) so ?item=<recordId> resolves even inside optional sections/items.
  const initialSelection = useMemo(
    () => resolveInitialSelection(buildAllBlocks(plan), itemParam),
    [plan, itemParam],
  );

  const [includeOptional, setIncludeOptional] = useState(initialSelection.includeOptional);
  const [selectedSectionId, setSelectedSectionId] = useState(initialSelection.sectionId);
  const [stepIndex, setStepIndex] = useState(initialSelection.stepIndex);
  const [sectionCompleted, setSectionCompleted] = useState(false);

  const visibleBlocks = useMemo<LessonSectionBlock[]>(() => {
    const filtered: LessonSectionBlock[] = [];
    for (const item of plan.core) {
      const steps = buildStepsForLearningSection(item, includeOptional);
      if (steps.length) filtered.push({ section: item.section, group: "core", note: item.note, steps });
    }
    if (includeOptional) {
      for (const item of plan.optional) {
        const steps = buildStepsForLearningSection(item, true);
        if (steps.length) filtered.push({ section: item.section, group: "optional", note: item.note, steps });
      }
    }
    return filtered;
  }, [plan, includeOptional]);

  const activeBlockIndex = Math.max(
    0,
    visibleBlocks.findIndex((b) => b.section.id === selectedSectionId),
  );
  const activeBlock = visibleBlocks[activeBlockIndex] ?? visibleBlocks[0];
  const currentStep = activeBlock?.steps[Math.min(stepIndex, Math.max(0, (activeBlock?.steps.length ?? 1) - 1))];

  const { progress, writeProgress } = useExpressLessonProgress(lesson);
  const completedSectionIds = useMemo(
    () => new Set(progress?.completedSectionIds ?? []),
    [progress],
  );
  const currentSectionStudied = activeBlock ? completedSectionIds.has(activeBlock.section.id) : false;

  const markableIds = useMemo(() => {
    const ids = new Set<string>();
    for (const block of visibleBlocks) {
      for (const step of block.steps) {
        if (step.targetRecordId) ids.add(step.targetRecordId);
      }
    }
    return [...ids];
  }, [visibleBlocks]);
  const study = useStudyMarks(markableIds);

  const allHanziCharacters = useMemo(() => {
    const chars: string[] = [];
    for (const block of visibleBlocks) {
      for (const step of block.steps) {
        if (step.kind === "vocabulary") {
          chars.push(...characters(text(step.entry.hanzi) ?? ""));
        } else if (step.kind === "writing") {
          chars.push(...characters(step.practiceWord));
        }
      }
    }
    return chars;
  }, [visibleBlocks]);
  const writing = useWritingProgress(allHanziCharacters);

  const currentRoute = searchParams.toString() ? `${pathname}?${searchParams}` : pathname;
  useStudyDestination(
    activeBlock
      ? {
          id: "express",
          href: currentRoute,
          label: t("Lesson {number}", { number: lesson.lesson_number }),
          itemId: currentStep?.targetRecordId ?? activeBlock.section.id,
        }
      : null,
  );

  function selectSection(nextSectionId: string) {
    setSelectedSectionId(nextSectionId);
    setStepIndex(0);
    setSectionCompleted(false);
    void writeProgress(nextSectionId, false);
  }

  const zhTitle = text(lesson.title.zh);
  const pyTitle = text(lesson.title.pinyin);
  const enTitle = text(lesson.title.en);
  const hasOptional =
    plan.optional.length > 0 ||
    plan.core.some((sec) => Boolean(sec.optionalExercises?.length || sec.referenceEntries?.length));

  const stepCellStates: ProgressCellState[] = activeBlock
    ? activeBlock.steps.map((step) => {
        if (currentSectionStudied) return "finished";
        if (step.kind === "writing" && getWordWritingStatus(step.practiceWord, writing.progress) === "perfect") {
          return "finished";
        }
        if (step.targetRecordId && study.marks[step.targetRecordId]?.studied) return "finished";
        return "pending";
      })
    : [];

  return (
    <div className="grid grid-cols-[minmax(0,_1fr)] gap-2 min-w-0">
      <PageHeading
        compact
        title={t("Lesson {number}", { number: lesson.lesson_number })}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 max-w-full">
            {zhTitle ? (
              <span className="text-(length:--type-section) max-w-full">
                <HanziCells text={zhTitle} />
              </span>
            ) : null}
            <span className="min-w-0">
              {pyTitle ? (
                <span className="pinyin mr-2">
                  <PinyinText>{pyTitle}</PinyinText>
                </span>
              ) : null}
              {enTitle ? <span className="meaning">{enTitle}</span> : null}
            </span>
          </span>
        }
        back={back}
      />

      <PronunciationNotice />

      {visibleBlocks.length === 0 ? (
        <StudyEmpty>
          <h2><T>No interactive steps in this lesson</T></h2>
          <p><T>Open the textbook reader to view the printed lesson pages.</T></p>
          {sourceLinks[lesson.sections[0]?.id ?? ""] ? (
            <Button asChild variant="secondary">
              <Link href={sourceLinks[lesson.sections[0].id]}>
                <T>See in lesson</T>
              </Link>
            </Button>
          ) : null}
        </StudyEmpty>
      ) : activeBlock ? (
        <>
          <details className="border-y border-y-border">
            <summary className="min-h-11 py-2.5 cursor-pointer list-item font-semibold text-(length:--type-label) text-primary">
              <T params={{ title: sectionLabel(activeBlock.section, t) }}>{"Section: {title}"}</T>
              {currentSectionStudied ? (
                <span className="muted font-normal"> · {t("Studied")}</span>
              ) : null}
            </summary>
            <div className="grid gap-3 pb-3.5 pt-1 min-w-0">
              <div className="grid gap-1.5 min-w-0">
                <LabeledField label={t("Section")} htmlFor="express-lesson-section">
                  <Select value={activeBlock.section.id} onValueChange={selectSection}>
                    <SelectTrigger id="express-lesson-section" className="w-full min-w-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {visibleBlocks.map((block) => {
                        const isStudied = completedSectionIds.has(block.section.id);
                        return (
                          <SelectItem key={block.section.id} value={block.section.id}>
                            {sectionLabel(block.section, t)}
                            {isStudied ? ` (${t("Studied")})` : ""}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </LabeledField>
                <p className="small muted m-0">
                  <T>Jump to another section of this lesson.</T>
                </p>
              </div>
              {hasOptional ? (
                <div className="grid gap-1.5 justify-items-start">
                  <Button
                    type="button"
                    variant={includeOptional ? "default" : "secondary"}
                    size="sm"
                    aria-pressed={includeOptional}
                    onClick={() => setIncludeOptional((prev) => !prev)}
                  >
                    {includeOptional ? t("Showing optional") : t("Include optional")}
                  </Button>
                  <p className="small muted m-0">
                    <T>Include extra vocabulary and writing prompts from the book.</T>
                  </p>
                </div>
              ) : null}
              <div className="grid gap-1.5 justify-items-start">
                <Button
                  type="button"
                  variant={currentSectionStudied ? "secondary" : "outline"}
                  size="sm"
                  aria-pressed={currentSectionStudied}
                  onClick={() => void writeProgress(activeBlock.section.id, true)}
                >
                  {currentSectionStudied ? <Seal data-size="sm" /> : <CheckIcon aria-hidden="true" />}
                  {currentSectionStudied ? t("Section studied") : t("Mark section studied")}
                </Button>
                <p className="small muted m-0">
                  <T>Count every step in this section as finished on your lesson progress.</T>
                </p>
              </div>
            </div>
          </details>

          <StepEngine
            key={activeBlock.section.id}
            steps={activeBlock.steps}
            index={stepIndex}
            onIndexChange={setStepIndex}
            completed={sectionCompleted}
            onCompleteChange={setSectionCompleted}
            cellStates={stepCellStates}
            unitLabel={t("Step")}
            getSourceHref={(step) =>
              sourceLinks[step.targetRecordId] ?? sourceLinks[step.sectionId] ?? null
            }
            recap={{
              title: currentSectionStudied ? t("Section studied") : t("Section complete"),
              summary:
                activeBlock.steps.length === 1
                  ? t("Completed {count} step in {title}.", {
                      count: activeBlock.steps.length,
                      title: sectionLabel(activeBlock.section, t),
                    })
                  : t("Completed {count} steps in {title}.", {
                      count: activeBlock.steps.length,
                      title: sectionLabel(activeBlock.section, t),
                    }),
              actions: (
                <>
                  <Button
                    type="button"
                    variant={currentSectionStudied ? "secondary" : "default"}
                    aria-pressed={currentSectionStudied}
                    onClick={() => void writeProgress(activeBlock.section.id, true)}
                  >
                    <CheckIcon aria-hidden="true" />
                    {currentSectionStudied ? t("Section studied") : t("Mark section studied")}
                  </Button>
                  {activeBlockIndex + 1 < visibleBlocks.length ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => selectSection(visibleBlocks[activeBlockIndex + 1].section.id)}
                    >
                      <T>Next section</T>
                      <ChevronRightIcon aria-hidden="true" />
                    </Button>
                  ) : null}
                </>
              ),
            }}
            renderStep={(step) => {
              if (step.kind === "vocabulary") {
                const hanzi = text(step.entry.hanzi) ?? "";
                const pinyin = text(step.entry.pinyin);
                const definitions = object(step.entry.definitions);
                const meaning = text(definitions.en);
                const pos = text(step.entry.part_of_speech);
                const writingStatus = getWordWritingStatus(hanzi, writing.progress);

                return (
                  <div className="grid gap-3 min-w-0">
                    {step.optionalReference ? (
                      <Badge variant="secondary" className="w-fit"><T>Name in source</T></Badge>
                    ) : null}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="m-0 zh text-(length:--type-lesson-title)" lang="zh-Hans">
                          {hanzi}
                        </p>
                        <p className="m-0 mt-1 pinyin">
                          <PinyinText>{pinyin ?? t("Pinyin not supplied")}</PinyinText>
                        </p>
                      </div>
                      {hanzi ? <SoundButton id={step.id} hanzi={hanzi} /> : null}
                    </div>
                    <p className="m-0 meaning text-(length:--type-body)">
                      {meaning ?? t("Meaning not supplied")}
                    </p>
                    {pos ? <span className="text-(length:--type-label) text-muted-foreground">{partOfSpeechName(pos, t)}</span> : null}
                    <StudyAidBubbles
                      hanzi={hanzi}
                      pinyin={pinyin}
                      itemId={step.targetRecordId}
                      bookId={bookId}
                    />
                    <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-t-vocabulary-border">
                      <StudyActions
                        id={step.targetRecordId}
                        label={hanzi || "word"}
                        mark={study.marks[step.targetRecordId]}
                        unavailable={study.isLoading || Boolean(study.error)}
                      />
                    </div>
                    {hanzi ? (
                      <details className="sentence-writing">
                        <summary><T>Practice writing these characters</T></summary>
                        <WritingBadge status={writingStatus} />
                        <CharacterPracticeLinks
                          word={hanzi}
                          sourceId={step.targetRecordId}
                          returnTo={currentRoute}
                        />
                      </details>
                    ) : null}
                  </div>
                );
              }

              if (step.kind === "dialogue") {
                const speaker = text(step.line.speaker);
                const hanzi = text(step.line.hanzi) ?? "";
                const pinyin = text(step.line.pinyin);
                const supplied = text(step.line.translation) ?? text(step.line.english);
                const learningAid = !supplied && hanzi ? text(translations[hanzi]) : undefined;

                return (
                  <div className="grid gap-3 min-w-0">
                    {speaker ? (
                      <Badge variant="secondary" className="w-fit" lang="zh-Hans">
                        {speaker}
                      </Badge>
                    ) : null}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="m-0 zh text-(length:--type-chinese)" lang="zh-Hans">
                          {hanzi}
                        </p>
                        {pinyin ? (
                          <p className="m-0 mt-1 pinyin">
                            <PinyinText>{pinyin}</PinyinText>
                          </p>
                        ) : null}
                      </div>
                      {hanzi ? <SoundButton id={step.id} hanzi={hanzi} /> : null}
                    </div>
                    {supplied ? (
                      <p className="m-0 meaning">{supplied}</p>
                    ) : learningAid ? (
                      <LearningTranslation as="p" lang="en" className="m-0">
                        {learningAid}
                      </LearningTranslation>
                    ) : null}
                    <StudyAidBubbles
                      hanzi={hanzi}
                      pinyin={pinyin}
                      itemId={step.targetRecordId}
                      bookId={bookId}
                    />
                    <div className="pt-2 border-t border-t-vocabulary-border">
                      <StudyActions
                        id={step.targetRecordId}
                        label={hanzi || "dialogue line"}
                        mark={study.marks[step.targetRecordId]}
                        unavailable={study.isLoading || Boolean(study.error)}
                        allowStudied
                      />
                    </div>
                  </div>
                );
              }

              if (step.kind === "comprehension") {
                return (
                  <div className="grid gap-3 min-w-0">
                    <h2 className="m-0 text-(length:--type-section)"><T>Comprehension questions</T></h2>
                    <SourceContent
                      context={sectionLabel(activeBlock.section, t)}
                      pronunciation
                      presentation="learning"
                      value={step.questions}
                      translations={translations}
                    />
                  </div>
                );
              }

              if (step.kind === "phonetics") {
                return (
                  <div className="grid gap-3 min-w-0">
                    {step.hasPhoneticList ? <PhoneticPronunciationNotice /> : null}
                    <SourceContent
                      context={sectionLabel(activeBlock.section, t)}
                      pronunciation
                      presentation="learning"
                      headingLevel={2}
                      value={step.value}
                      field={step.field}
                      translations={translations}
                    />
                  </div>
                );
              }

              if (step.kind === "grammar") {
                if (!step.point) {
                  return (
                    <SourceContent
                      context={sectionLabel(activeBlock.section, t)}
                      pronunciation
                      presentation="learning"
                      headingLevel={2}
                      value={step.fallbackContent ?? {}}
                      translations={translations}
                    />
                  );
                }
                const pointId = text(step.point.id) ?? step.targetRecordId;
                const topicZh = text(step.point.topic_zh) ?? "";
                const topicEn = text(step.point.topic_en);
                const category = grammarCategoryById.get(pointId);
                return (
                  <div className="grid gap-3 min-w-0">
                    {topicZh ? (
                      <h2 className="m-0 text-(length:--type-title)">
                        <HanziCells text={topicZh} />
                      </h2>
                    ) : null}
                    {topicEn ? (
                      <p className={hasToneMarks(topicEn) ? "pinyin m-0" : "meaning m-0 font-semibold"}>
                        <PinyinText>{topicEn}</PinyinText>
                      </p>
                    ) : null}
                    <SourceContent
                      context={topicZh || sectionLabel(activeBlock.section, t)}
                      pronunciation
                      presentation="learning"
                      headingLevel={topicZh ? 3 : 2}
                      value={Object.fromEntries(
                        Object.entries(step.point).filter(
                          ([key]) => !["id", "topic_zh", "topic_en"].includes(key),
                        ),
                      )}
                      translations={translations}
                    />
                    <StudyAidBubbles
                      hanzi={topicZh}
                      pinyin={topicEn && hasToneMarks(topicEn) ? topicEn : null}
                      grammarId={pointId}
                      bookId={bookId}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-t-vocabulary-border">
                      <StudyActions
                        id={pointId}
                        label={topicZh || "grammar point"}
                        mark={study.marks[pointId]}
                        unavailable={study.isLoading || Boolean(study.error)}
                        allowStudied
                      />
                      {category ? (
                        <Button asChild variant="secondary" size="sm">
                          <Link href={`/express/grammar/${category}/${pointId}?book=${encodeURIComponent(bookId)}`}>
                            <T>Worked examples & check</T>
                            <ChevronRightIcon size={16} aria-hidden="true" />
                          </Link>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              }

              if (step.kind === "exercise") {
                const definition = readExercise(step.exercise);
                return (
                  <div className="grid gap-3 min-w-0">
                    <h2 className="m-0 text-(length:--type-section)">
                      {step.exercise.number !== undefined
                        ? t("Exercise {number}", { number: String(step.exercise.number) })
                        : t("Source exercise")}
                    </h2>
                    <SourceContent
                      context={sectionLabel(activeBlock.section, t)}
                      pronunciation
                      presentation="learning"
                      value={displayExercise(step.exercise, definition)}
                      translations={translations}
                    />
                    {text(step.exercise.id) ? (
                      <ExerciseRunner exercise={step.exercise} revision={revision} />
                    ) : (
                      <StudyAlert variant="info">
                        <T>This exercise has no canonical ID; responses cannot be saved.</T>
                      </StudyAlert>
                    )}
                  </div>
                );
              }

              if (step.kind === "writing") {
                const writingStatus = getWordWritingStatus(step.practiceWord, writing.progress);
                return (
                  <div className="grid gap-3 min-w-0">
                    <SourceContent
                      context={sectionLabel(activeBlock.section, t)}
                      pronunciation
                      presentation="learning"
                      headingLevel={2}
                      value={step.content}
                      translations={translations}
                    />
                    <h2 className="m-0 text-(length:--type-subheading)"><T>Practice characters</T></h2>
                    <WritingBadge status={writingStatus} />
                    <CharacterPracticeLinks
                      word={step.practiceWord}
                      sourceId={step.sectionId}
                      returnTo={currentRoute}
                    />
                  </div>
                );
              }

              return (
                <SourceContent
                  context={sectionLabel(activeBlock.section, t)}
                  pronunciation
                  presentation="learning"
                  headingLevel={2}
                  value={step.value}
                  field={step.field}
                  translations={translations}
                />
              );
            }}
          />

          {activeBlock.section.source || activeBlock.note ? (
            <SourceDetails
              source={activeBlock.section.source ?? {}}
              verification={activeBlock.section.verification}
              notes={activeBlock.note ? [activeBlock.note] : undefined}
              id={activeBlock.section.id}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
