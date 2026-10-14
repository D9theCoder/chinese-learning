import type { Section } from "@/lib/corpus/lesson.generated";
import { records, text, object } from "@/lib/corpus/content";
import { SourceContent } from "./SourceContent";
import { VocabularyList } from "@/components/vocabulary/VocabularyList";
import { ExerciseResponse } from "@/components/exercises/ExerciseResponse";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";

type Props = { section: Section; revision: string };
export function PhoneticsSection({ section }: Props) {
  return (
    <div className="phonetics-content">
      <SourceContent value={section.content} compact />
    </div>
  );
}
export function VocabularySection({ section, revision }: Props) {
  return (
    <>
      <VocabularyList
        entries={records(section.content.entries)}
        revision={revision}
      />
    </>
  );
}
export function TextSection({ section }: Props) {
  return (
    <>
      {records(section.content.lines).map((line, index) => {
        const hasSpeaker = Boolean(text(line.speaker));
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
                {text(line.hanzi)}
              </div>
              {text(line.pinyin) ? (
                <div className="pinyin">{text(line.pinyin)}</div>
              ) : null}
              {text(line.translation) ? (
                <div className="meaning">{text(line.translation)}</div>
              ) : null}
            </div>
          </div>
        );
      })}
      {records(section.content.comprehension_questions).length ? (
        <>
          <h3>Comprehension questions</h3>
          <SourceContent value={section.content.comprehension_questions} />
        </>
      ) : null}
    </>
  );
}
export function GrammarSection({ section }: Props) {
  return <SourceContent value={section.content} />;
}
export function ExerciseSection({ section }: Props) {
  return (
    <>
      {records(section.content.exercises).map((exercise, index) => (
        <div className="source-group" key={text(exercise.id) ?? index}>
          <h3>
            {exercise.number !== undefined
              ? `Exercise ${exercise.number}`
              : "Source exercise"}
          </h3>
          <SourceContent value={exercise} />
          {text(exercise.id) ? (
            <ExerciseResponse exerciseId={String(exercise.id)} />
          ) : (
            <Alert variant="warning">
              This exercise has no canonical ID. Read it here; saved responses
              are unavailable.
            </Alert>
          )}
        </div>
      ))}
    </>
  );
}
export function CharacterWritingSection({ section }: Props) {
  return (
    <>
      <SourceContent
        value={Object.fromEntries(
          Object.entries(section.content).filter(
            ([key]) => key !== "practice_characters",
          ),
        )}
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
export function ClassroomActivitySection({ section }: Props) {
  return <SourceContent value={section.content} />;
}
export function SummarySection({ section }: Props) {
  return <SourceContent value={section.content} />;
}
export function OtherSection({ section }: Props) {
  return <SourceContent value={section.content} />;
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
    <SourceContent value={object(props.section.content)} />
  );
}
