import type { SourceObject } from "@/lib/corpus/content";
import type { LearningTranslations } from "@/lib/learning/translations";
import type { Section } from "@/lib/corpus/lesson.generated";
import { records, text, object } from "@/lib/corpus/content";
import { SourceContent } from "./SourceContent";
import { VocabularyList } from "@/components/vocabulary/VocabularyList";
import { ExerciseResponse } from "@/components/exercises/ExerciseResponse";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";

type Props = {
  section: Section;
  revision: string;
  translations?: LearningTranslations;
  learning?: boolean;
  referenceEntries?: SourceObject[];
};
export function PhoneticsSection({ section, translations, learning }: Props) {
  return (
    <div className="phonetics-content">
      <SourceContent
        value={section.content}
        compact
        translations={learning ? translations : undefined}
      />
    </div>
  );
}
export function VocabularySection({
  section,
  revision,
  referenceEntries,
  learning,
}: Props) {
  return (
    <>
      <VocabularyList
        entries={records(section.content.entries)}
        revision={revision}
      />
      {learning && referenceEntries?.length ? (
        <details className="optional-practice source-reference">
          <summary>Names in the source ({referenceEntries.length})</summary>
          <VocabularyList entries={referenceEntries} revision={revision} />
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
        const suppliedTranslation =
          text(line.translation) ?? text(line.english);
        const learningTranslation =
          !suppliedTranslation && learning && hanzi
            ? text(translations?.[hanzi])
            : undefined;
        return (
          <div
            className={`dialogue-line${hasSpeaker ? " has-speaker" : ""}`}
            key={text(line.id) ?? index}
          >
            {hasSpeaker ? (
              <div className="speaker" lang="zh-Hans">
                {text(line.speaker)}
              </div>
            ) : null}
            <div className="dialogue-content">
              <div className="zh" lang="zh-Hans">
                {hanzi}
              </div>
              {text(line.pinyin) ? (
                <div className="pinyin">{text(line.pinyin)}</div>
              ) : null}
              {suppliedTranslation ? (
                <div className="meaning">{suppliedTranslation}</div>
              ) : learningTranslation ? (
                <div className="meaning learning-translation" lang="en">
                  {learningTranslation}
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
      {records(section.content.comprehension_questions).length ? (
        <>
          <h3>Comprehension questions</h3>
          <SourceContent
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
      value={section.content}
      translations={learning ? translations : undefined}
    />
  );
}
export function ExerciseSection({ section, translations, learning }: Props) {
  return (
    <>
      {records(section.content.exercises).map((exercise, index) => (
        <div className="source-group" key={text(exercise.id) ?? index}>
          <h3>
            {exercise.number !== undefined
              ? `Exercise ${exercise.number}`
              : "Source exercise"}
          </h3>
          <SourceContent
            value={exercise}
            translations={learning ? translations : undefined}
          />
          {text(exercise.id) ? (
            <ExerciseResponse exerciseId={String(exercise.id)} />
          ) : (
            <Alert variant="info">
              This exercise has no canonical ID; responses cannot be saved.
            </Alert>
          )}
        </div>
      ))}
    </>
  );
}
export function CharacterWritingSection({
  section,
  translations,
  learning,
}: Props) {
  return (
    <>
      <SourceContent
        value={Object.fromEntries(
          Object.entries(section.content).filter(
            ([key]) => key !== "practice_characters",
          ),
        )}
        translations={learning ? translations : undefined}
      />
      <p className="small muted">
        Printed writing diagrams are not included. Interactive practice uses
        separately attributed stroke geometry.
      </p>
      <h3>Practice characters</h3>
      <div className="chips">
        {records(section.content.practice_characters).map((entry, index) =>
          text(entry.character) ? (
            <Button asChild variant="outline" className="character-chip" key={index}>
              <a
                lang="zh-Hans"
                href={`/writing?character=${encodeURIComponent(String(entry.character))}&source=${section.id}`}
              >
                {String(entry.character)}
              </a>
            </Button>
          ) : null,
        )}
      </div>
    </>
  );
}
export function ClassroomActivitySection({
  section,
  translations,
  learning,
}: Props) {
  return (
    <SourceContent
      value={section.content}
      translations={learning ? translations : undefined}
    />
  );
}
export function SummarySection({ section, translations, learning }: Props) {
  return (
    <SourceContent
      value={section.content}
      translations={learning ? translations : undefined}
    />
  );
}
export function OtherSection({ section, translations, learning }: Props) {
  return (
    <SourceContent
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
      value={object(props.section.content)}
      translations={props.learning ? props.translations : undefined}
    />
  );
}
