import type { SourceObject } from "@/lib/corpus/content";
import type { LearningTranslations } from "@/lib/learning/translations";
import type { Section } from "@/lib/corpus/lesson.generated";
import { records, text, object } from "@/lib/corpus/content";
import { SourceContent } from "./SourceContent";
import { VocabularyList } from "@/components/vocabulary/VocabularyList";
import { ExerciseRunner } from "@/components/exercises/ExerciseRunner";
import { displayExercise, readExercise } from "@/lib/exercises/types";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import type { ReactNode } from "react";
import { CharacterPracticeLinks } from "@/components/progress/StudyProgress";
import { PhoneticPronunciationNotice, SoundButton } from "@/components/express/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { LearningTranslation } from "@/components/lessons/LearningTranslation";
import { T } from "@/components/ui/T";
import { useT } from "@/lib/i18n/LanguageProvider";

const speakerClass =
  "text-(length:--type-label) text-primary inline-block py-0 px-2.5 rounded-[6px] bg-accent font-[650] leading-[1.7]";

type Props = {
  section: Section;
  revision: string;
  translations?: LearningTranslations;
  learning?: boolean;
  referenceEntries?: SourceObject[];
  /** Same-origin lesson route to return to from practice links. */
  returnTo?: string;
};
export function PhoneticsSection({ section, translations, learning }: Props) {
  return (
    <div className="phonetics-content">
      {records(section.content.notes).some(
        (note) => Array.isArray(note.initials) || Array.isArray(note.finals),
      ) && <PhoneticPronunciationNotice />}
      <SourceContent
        context={section.title?.en ?? section.title?.zh ?? section.id}
        pronunciation
        presentation={learning ? "learning" : "source"}
        value={section.content}
        compact
        translations={learning ? translations : undefined}
      />
    </div>
  );
}
export function VocabularySection({ section, revision, referenceEntries, learning, returnTo }: Props) {
  const t = useT();
  return (
    <>
      <VocabularyList
        pronunciation
        layout="columns"
        entries={records(section.content.entries)}
        revision={revision}
        returnTo={returnTo}
      />
      {learning && referenceEntries?.length ? (
        <details className="my-6 mx-0 optional-practice source-reference">
          <summary><T params={{ count: referenceEntries.length }}>{t("Names in the source ({count})")}</T></summary>
          <VocabularyList
            pronunciation
            layout="columns"
            entries={referenceEntries}
            revision={revision}
            returnTo={returnTo}
          />
        </details>
      ) : null}
    </>
  );
}
export function TextSection({ section, translations, learning }: Props) {
  return (
    <>
      {records(section.content.lines).map((line, index) => {
        const hasSpeaker = Boolean(text(line.speaker));
        const hanzi = text(line.hanzi);
        const suppliedTranslation = text(line.translation) ?? text(line.english);
        const learningTranslation =
          !suppliedTranslation && learning && hanzi ? text(translations?.[hanzi]) : undefined;
        return (
          <div
            className={`py-3.5 px-3 border-b-0 rounded-[8px] dialogue-line${hasSpeaker ? " has-speaker" : ""}`}
            key={text(line.id) ?? index}
            id={text(line.id) ? `source-${line.id}` : undefined}
          >
            {hasSpeaker ? (
              <div className={speakerClass} lang="zh-Hans">
                {text(line.speaker)}
              </div>
            ) : null}
            <div className="min-w-0 dialogue-content">
              <div className="flex items-center gap-2 min-w-0 pronunciation-heading">
                <div className="zh" lang="zh-Hans">
                  {hanzi}
                </div>
                {hanzi && (
                  <SoundButton
                    id={`lesson-line:${text(line.id) ?? `${section.id}:${index}`}`}
                    hanzi={hanzi}
                  />
                )}
              </div>
              {text(line.pinyin) ? (
                <div className="pinyin">
                  <PinyinText>{text(line.pinyin)}</PinyinText>
                </div>
              ) : null}
              {suppliedTranslation ? (
                <div className="meaning">{suppliedTranslation}</div>
              ) : learningTranslation ? (
                <LearningTranslation as="div"
                  lang="en"
                >
                  {learningTranslation}
                </LearningTranslation>
              ) : null}
            </div>
          </div>
        );
      })}
      {records(section.content.comprehension_questions).length ? (
        <>
          <h3><T>Comprehension questions</T></h3>
          <SourceContent
            context={section.title?.en ?? section.title?.zh ?? section.id}
            pronunciation
            presentation={learning ? "learning" : "source"}
            value={section.content.comprehension_questions}
            translations={learning ? translations : undefined}
          />
        </>
      ) : null}
    </>
  );
}
export function GrammarSection({ section, translations, learning }: Props) {
  return (
    <SourceContent
      context={section.title?.en ?? section.title?.zh ?? section.id}
      pronunciation
      presentation={learning ? "learning" : "source"}
      value={section.content}
      translations={learning ? translations : undefined}
    />
  );
}
export function ExerciseSection({ section, translations, learning, revision }: Props) {
  const t = useT();
  return (
    <>
      {records(section.content.exercises).map((exercise, index) => {
        const definition = readExercise(exercise);
        return (
          <div className="source-group" key={text(exercise.id) ?? index}>
            <h3>{exercise.number !== undefined ? `Exercise ${exercise.number}` : t("Source exercise")}</h3>
            <SourceContent
              context={section.title?.en ?? section.title?.zh ?? section.id}
              pronunciation
              presentation={learning ? "learning" : "source"}
              value={displayExercise(exercise, definition)}
              translations={learning ? translations : undefined}
            />
            {text(exercise.id) ? (
              <ExerciseRunner exercise={exercise} revision={revision} />
            ) : (
              <Alert variant="info"><T>This exercise has no canonical ID; responses cannot be saved.</T></Alert>
            )}
          </div>
        );
      })}
    </>
  );
}
export function CharacterWritingSection({ section, translations, learning, returnTo }: Props) {
  return (
    <>
      <SourceContent
        context={section.title?.en ?? section.title?.zh ?? section.id}
        pronunciation
        presentation={learning ? "learning" : "source"}
        value={Object.fromEntries(
          Object.entries(section.content).filter(([key]) => key !== "practice_characters"),
        )}
        translations={learning ? translations : undefined}
      />
      <h3><T>Practice characters</T></h3>
      <CharacterPracticeLinks
        word={records(section.content.practice_characters)
          .map((entry) => text(entry.character) ?? "")
          .join("")}
        sourceId={section.id}
        returnTo={returnTo}
      />
    </>
  );
}
export function ClassroomActivitySection({ section, translations, learning }: Props) {
  return (
    <SourceContent
      context={section.title?.en ?? section.title?.zh ?? section.id}
      pronunciation
      presentation={learning ? "learning" : "source"}
      value={section.content}
      translations={learning ? translations : undefined}
    />
  );
}
export function SummarySection({ section, translations, learning }: Props) {
  return (
    <SourceContent
      context={section.title?.en ?? section.title?.zh ?? section.id}
      pronunciation
      presentation={learning ? "learning" : "source"}
      value={section.content}
      translations={learning ? translations : undefined}
    />
  );
}
export function OtherSection({ section, translations, learning }: Props) {
  return (
    <SourceContent
      context={section.title?.en ?? section.title?.zh ?? section.id}
      pronunciation
      presentation={learning ? "learning" : "source"}
      value={section.content}
      translations={learning ? translations : undefined}
    />
  );
}
const renderers = {
  phonetics: PhoneticsSection,
  vocabulary: VocabularySection,
  text: TextSection,
  grammar: GrammarSection,
  exercise: ExerciseSection,
  character_writing: CharacterWritingSection,
  classroom_activity: ClassroomActivitySection,
  summary: SummarySection,
  other: OtherSection,
} satisfies Record<Section["type"], (props: Props) => ReactNode>;
export function SectionRenderer(props: Props) {
  const Renderer = renderers[props.section.type];
  return Renderer ? (
    <Renderer {...props} />
  ) : (
    <SourceContent
      context={props.section.title?.en ?? props.section.title?.zh ?? props.section.id}
      pronunciation
      presentation={props.learning ? "learning" : "source"}
      value={object(props.section.content)}
      translations={props.learning ? props.translations : undefined}
    />
  );
}
