"use client";

import { useId, type ReactNode } from "react";
import { SpeakerIcon, StopIcon } from "@/components/icons";
import type { SourceObject } from "@/lib/corpus/content";
import type { LearningTranslations } from "@/lib/learning/translations";
import type { Section } from "@/lib/corpus/lesson.generated";
import { records, text, object } from "@/lib/corpus/content";
import { SourceContent } from "@/components/source/SourceContent";
import { VocabularyList } from "@/components/source/VocabularyList";
import { Button } from "@/components/ui/button";
import { CharacterPracticeLinks } from "@/components/progress/StudyProgress";
import {
  PhoneticPronunciationNotice,
  SoundButton,
  usePronunciation,
} from "@/components/pronunciation/Pronunciation";
import { StudyAlert } from "@/components/ui/study-alert";
import { PinyinText } from "@/components/ui/pinyin-text";
import { LearningTranslation } from "@/components/source/LearningTranslation";
import { T } from "@/components/ui/T";
import { sectionAudioOf } from "@/lib/corpus/section-audio";
import { corpusUrl } from "@/lib/corpus/urls";
import { useT } from "@/lib/i18n/LanguageProvider";
import { ExerciseHeading } from "./ExerciseHeading";
import { InkNote, InkText } from "./InkText";
import { lessonPropOf, textReceipts, type Receipt } from "@/lib/lessons/props";
import { lessonIdOf } from "@/lib/corpus/ids";
import { exerciseBody, LessonExercise, printedExerciseContent } from "./LessonExercise";

export { printedExerciseContent };

const speakerClass = "dialogue-speaker";

function collectPrintedHanzi(value: unknown, seen = new Set<string>(), out: string[] = []): string[] {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed && /\p{Script=Han}/u.test(trimmed) && !/[.…_]/u.test(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
    return out;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectPrintedHanzi(item, seen, out);
    return out;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as SourceObject)) {
      if (
        key === "audio" ||
        key.includes("pinyin") ||
        key === "english" ||
        key === "en" ||
        key.endsWith("_en")
      ) {
        continue;
      }
      collectPrintedHanzi(entry, seen, out);
    }
  }
  return out;
}

/**
 * One speaker button for a listening section: plays the textbook recording when
 * it is mounted, otherwise the section's printed Hanzi with the device voice. No track number and no explanation box; the
 * device-voice attribution lives in the accessible name, the tooltip and
 * Settings. Hidden when no Mandarin voice is available or nothing is printed.
 */
export function SectionVoiceButton({ section, sectionAudio }: { section: Section; sectionAudio?: SourceObject }) {
  const t = useT();
  const speech = usePronunciation();
  const controlId = useId();
  const audio = sectionAudioOf(section.content) ?? sectionAudio;
  if (!audio || !speech) return null;
  if (audio.available === true && text(audio.asset_uri)) {
    const recordingId = recordingIdOf(section);
    const playing = speech.recording.active === recordingId;
    const recordingLabel = t(playing ? "Stop the textbook recording" : "Play the textbook recording");
    return (
      <Button
        type="button"
        variant={playing ? "default" : "ghost"}
        size="icon"
        className="flex-none"
        aria-pressed={playing}
        aria-label={recordingLabel}
        title={recordingLabel}
        data-section-recording=""
        onClick={() => speech.playRecording(recordingId, corpusUrl.audio(section.id))}
      >
        {playing ? <StopIcon aria-hidden="true" /> : <SpeakerIcon aria-hidden="true" />}
      </Button>
    );
  }
  // Reading an exercise aloud would give its prompts away, so only its recording plays.
  if (!speech.state.available || section.type === "exercise") return null;
  const combinedHanzi = collectPrintedHanzi(section.content).join(" ");
  if (!combinedHanzi) return null;
  const listenId = `listening:${section.id}:${controlId}`;
  const active = speech.state.active === listenId;
  const label = t("Play this section (device voice)");
  return (
    <Button
      type="button"
      variant={active ? "default" : "ghost"}
      size="icon"
      className="flex-none"
      aria-pressed={active}
      aria-label={label}
      title={label}
      data-section-voice=""
      onClick={() => speech.speak(listenId, combinedHanzi)}
    >
      {active ? <StopIcon aria-hidden="true" /> : <SpeakerIcon aria-hidden="true" />}
    </Button>
  );
}

const recordingIdOf = (section: Section) => `recording:${section.id}`;

/** Says when this section's own recording could not play. */
export function SectionRecordingNotice({ section }: { section: Section }) {
  const t = useT();
  const recording = usePronunciation()?.recording;
  return recording?.error && recording.failed === recordingIdOf(section) ? (
    <StudyAlert variant="error" className="mt-3">
      {t(recording.error)}
    </StudyAlert>
  ) : null;
}

type Props = {
  section: Section;
  revision: string;
  sectionAudio?: SourceObject;
  translations?: LearningTranslations;
  learning?: boolean;
  referenceEntries?: SourceObject[];
  /** Same-origin lesson route to return to from practice links. */
  returnTo?: string;
  sectionHidden?: boolean;
  practiceId?: string | null;
};

function PhoneticsSection({ section, translations, learning }: Props) {
  const context = section.title?.en ?? section.title?.zh ?? section.id;
  const exercises = records(section.content.exercises);
  const rest = Object.fromEntries(Object.entries(section.content).filter(([key]) => key !== "exercises"));
  return (
    <div className="phonetics-content">
      {records(section.content.notes).some(
        (note) => Array.isArray(note.initials) || Array.isArray(note.finals),
      ) && <PhoneticPronunciationNotice />}
      {exercises.map((exercise, index) => {
        const id = text(exercise.id) ?? `${section.id}:${index}`;
        return (
          <div key={id} className="phonetics-exercise mb-6 last:mb-0" id={text(exercise.id) ? `source-${exercise.id}` : undefined}>
            <ExerciseHeading
              id={id}
              number={exercise.number as string | number | undefined}
              promptZh={text(exercise.prompt_zh)}
              promptEn={text(exercise.prompt_en)}
            />
            <SourceContent
              context={context}
              pronunciation
              presentation={learning ? "learning" : "source"}
              value={exerciseBody(exercise)}
              compact
              translations={translations}
            />
          </div>
        );
      })}
      {Object.keys(rest).length ? (
        <SourceContent
          context={context}
          pronunciation
          presentation={learning ? "learning" : "source"}
          value={rest}
          compact
          translations={translations}
        />
      ) : null}
    </div>
  );
}

function VocabularySection({ section, revision, referenceEntries, learning, returnTo }: Props) {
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
          <summary><T params={{ count: referenceEntries.length }}>{"Names in this lesson ({count})"}</T></summary>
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

/** The sum a shopping text arrives at, printed the way its till would. */
function ReceiptTotal({ receipt }: { receipt: Receipt }) {
  const t = useT();
  return (
    <div className="receipt-total" role="group" aria-label={t("The sum in this text")}>
      {receipt.items.map(({ hanzi, price, count }) => (
        <p key={hanzi}>
          <span lang="zh-Hans">{hanzi}</span> {price.toFixed(2)} × {count}
          <span className="ticket-figure">{(price * count).toFixed(2)}</span>
        </p>
      ))}
      <p className="receipt-sum">
        <span lang="zh-Hans">一共</span>
        <span className="ticket-figure">{receipt.total.toFixed(2)}</span>
      </p>
    </div>
  );
}

function DialogueLines({ section, lines, translations }: Pick<Props, "section" | "translations"> & { lines: SourceObject[] }) {
  return lines.map((line, index) => {
        const hasSpeaker = Boolean(text(line.speaker));
        const hanzi = text(line.hanzi);
        const suppliedTranslation = text(line.translation) ?? text(line.english);
        const learningTranslation =
          !suppliedTranslation && hanzi ? text(translations?.[hanzi]) : undefined;
        return (
          <div
            className={`dialogue-line${hasSpeaker ? " has-speaker" : ""}`}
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
                  {hanzi ? <InkText>{hanzi}</InkText> : null}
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
                <LearningTranslation as="div" lang="en">
                  {learningTranslation}
                </LearningTranslation>
              ) : null}
            </div>
          </div>
        );
      });
}

function TextSection({ section, translations, learning }: Props) {
  const lines = records(section.content.lines);
  const receipt = textReceipts[section.id];
  return (
    <>
      {lines.length ? (
        <>
          <div className="lesson-ground" data-paper={lessonPropOf(lessonIdOf(section.id) ?? "").paper}>
            <div className="lesson-paper">
              <DialogueLines section={section} lines={lines} translations={translations} />
              {receipt && lines.at(-1)?.id === receipt.after ? <ReceiptTotal receipt={receipt} /> : null}
            </div>
          </div>
          <InkNote />
        </>
      ) : null}
      {records(section.content.comprehension_questions).length ? (
        <>
          <h3><T>Comprehension questions</T></h3>
          <SourceContent
            context={section.title?.en ?? section.title?.zh ?? section.id}
            pronunciation
            presentation={learning ? "learning" : "source"}
            value={section.content.comprehension_questions}
            field="comprehension_questions"
            translations={translations}
          />
        </>
      ) : null}
    </>
  );
}

function GrammarSection({ section, translations, learning }: Props) {
  return (
    <SourceContent
      context={section.title?.en ?? section.title?.zh ?? section.id}
      pronunciation
      presentation={learning ? "learning" : "source"}
      value={section.content}
      translations={translations}
    />
  );
}

function ExerciseSection({
  section,
  revision,
  translations,
  learning,
  sectionHidden,
  practiceId,
}: Props) {
  const instructions = text(section.content.instructions);
  const sectionContext = section.title?.en ?? section.title?.zh ?? section.id;
  return (
    <>
      {instructions ? <p className="source-prose mb-3">{instructions}</p> : null}
      {records(section.content.exercises).map((exercise, index) => {
        const exerciseId = text(exercise.id);
        return (
          <LessonExercise
            key={exerciseId ?? index}
            exercise={exercise}
            sectionId={section.id}
            index={index}
            sectionContext={sectionContext}
            revision={revision}
            translations={translations}
            learning={learning}
            sectionHidden={sectionHidden}
            autoPractice={Boolean(exerciseId && practiceId === exerciseId)}
          />
        );
      })}
    </>
  );
}

function CharacterWritingSection({ section, translations, learning, returnTo }: Props) {
  const contextEntries = Object.entries(section.content).filter(
    ([key]) => key !== "practice_characters",
  );
  const practiceChars = records(section.content.practice_characters);
  return (
    <>
      {contextEntries.length ? (
        <SourceContent
          context={section.title?.en ?? section.title?.zh ?? section.id}
          pronunciation
          presentation={learning ? "learning" : "source"}
          value={Object.fromEntries(contextEntries)}
          translations={translations}
        />
      ) : null}
      {practiceChars.length ? (
        <>
          <h3><T>Practise characters</T></h3>
          <CharacterPracticeLinks
            word={practiceChars.map((entry) => text(entry.character) ?? "").join("")}
            sourceId={section.id}
            returnTo={returnTo}
          />
        </>
      ) : null}
    </>
  );
}

function PlainSection({ section, translations, learning }: Props) {
  return (
    <SourceContent
      context={section.title?.en ?? section.title?.zh ?? section.id}
      pronunciation
      presentation={learning ? "learning" : "source"}
      value={section.content}
      translations={translations}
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
  classroom_activity: PlainSection,
  summary: PlainSection,
  other: PlainSection,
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
      translations={props.translations}
    />
  );
}
