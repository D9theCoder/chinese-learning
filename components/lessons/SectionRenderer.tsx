"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import { SpeakerIcon, StopIcon } from "@/components/icons";
import type { SourceObject } from "@/lib/corpus/content";
import type { LearningTranslations } from "@/lib/learning/translations";
import type { Section } from "@/lib/corpus/lesson.generated";
import { lessonNumberOf } from "@/lib/corpus/ids";
import { records, text, object } from "@/lib/corpus/content";
import { SourceContent } from "@/components/source/SourceContent";
import { VocabularyList } from "@/components/source/VocabularyList";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/layout/Icon";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { CharacterPracticeLinks } from "@/components/progress/StudyProgress";
import {
  PhoneticPronunciationNotice,
  SoundButton,
  usePronunciation,
} from "@/components/pronunciation/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { LearningTranslation } from "@/components/source/LearningTranslation";
import { T } from "@/components/ui/T";
import { useT } from "@/lib/i18n/LanguageProvider";
import { practiseHref } from "./practise-link";

const speakerClass =
  "text-(length:--type-label) text-primary inline-block py-0 px-2.5 rounded-(--radius-control) bg-accent font-[650] leading-[1.7]";

const listeningPanelClass =
  "mb-5 rounded-(--radius) border border-rule bg-background/60 p-4";

const exerciseCardClass =
  "source-group mb-5 rounded-(--radius) border border-border bg-background/40 p-4 last:mb-0";

const ANSWER_KEY_FIELDS = [
  "answers",
  "blanks",
  "answer_orders",
  "scoring",
  "answer_provenance",
  "answer",
  "explanation_en",
] as const;

/** Strips answer-key metadata so printed exercises stay readable in the book without answers or inputs. */
export function printedExerciseContent(exercise: SourceObject): SourceObject {
  const copy = structuredClone(exercise);
  const strip = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const entry of value) strip(entry);
      return;
    }
    if (value === null || typeof value !== "object") return;
    const target = value as SourceObject;
    for (const key of ANSWER_KEY_FIELDS) delete target[key];
    for (const child of Object.values(target)) strip(child);
  };
  strip(copy);
  return copy;
}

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

function ListeningAudioControl({
  section,
  sectionAudio,
}: {
  section: Section;
  sectionAudio?: SourceObject;
}) {
  const t = useT();
  const speech = usePronunciation();
  const controlId = useId();
  const ownAudio =
    section.content.audio &&
    typeof section.content.audio === "object" &&
    !Array.isArray(section.content.audio)
      ? (section.content.audio as SourceObject)
      : undefined;
  const audio = ownAudio ?? sectionAudio;
  if (!audio) return null;

  const trackLabel =
    text(audio.note) ??
    (text(audio.track_indicator)
      ? t("Audio track {track}", { track: String(audio.track_indicator) })
      : t("Listening audio metadata"));
  const hanziSegments = collectPrintedHanzi(section.content);
  const combinedHanzi = hanziSegments.join(" ");
  const listenId = `listening:${section.id}:${controlId}`;
  const active = speech?.state.active === listenId;
  const status = speech?.state.status;
  const unavailableReason =
    speech && !speech.state.available && status !== "loading_voices"
      ? speech.state.message ||
        t("Device voice playback is hidden because no local Chinese voice is available on this device.")
      : null;

  return (
    <div className={listeningPanelClass} data-listening-audio="">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 grid gap-0.5">
          <p className="m-0 text-(length:--type-label) font-semibold text-primary">
            {trackLabel}
          </p>
          <p className="m-0 small muted">
            <T>Textbook recording not bundled. Playback uses your device voice, not the textbook recording.</T>
          </p>
        </div>
        {speech?.state.available && combinedHanzi ? (
          <Button
            type="button"
            variant={active ? "default" : "secondary"}
            size="sm"
            aria-pressed={active}
            onClick={() => speech.speak(listenId, combinedHanzi)}
          >
            {active ? <StopIcon aria-hidden="true" /> : <SpeakerIcon aria-hidden="true" />}
            {active ? t("Stop device voice") : t("Play with device voice")}
          </Button>
        ) : null}
      </div>
      {speech?.state.available && !combinedHanzi ? (
        <p className="mt-2 mb-0 small muted">
          <T>No printed Hanzi text appears in this listening item.</T>
        </p>
      ) : null}
      {status === "loading_voices" ? (
        <p className="mt-2 mb-0 small muted" role="status">
          <T>Checking device pronunciation…</T>
        </p>
      ) : null}
      {unavailableReason ? (
        <p className="mt-2 mb-0 small muted" role="status">
          {unavailableReason}
        </p>
      ) : null}
    </div>
  );
}

type Props = {
  section: Section;
  revision: string;
  lessonNumber?: number;
  sectionAudio?: SourceObject;
  translations?: LearningTranslations;
  learning?: boolean;
  referenceEntries?: SourceObject[];
  /** Same-origin lesson route to return to from practice links. */
  returnTo?: string;
};

function PhoneticsSection({ section, sectionAudio, translations, learning }: Props) {
  return (
    <div className="phonetics-content">
      <ListeningAudioControl section={section} sectionAudio={sectionAudio} />
      {records(section.content.notes).some(
        (note) => Array.isArray(note.initials) || Array.isArray(note.finals),
      ) && <PhoneticPronunciationNotice />}
      <SourceContent
        context={section.title?.en ?? section.title?.zh ?? section.id}
        pronunciation
        presentation={learning ? "learning" : "source"}
        value={section.content}
        compact
        translations={translations}
      />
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
          <summary><T params={{ count: referenceEntries.length }}>{"Names in the source ({count})"}</T></summary>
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

function TextSection({ section, sectionAudio, translations, learning }: Props) {
  return (
    <>
      <ListeningAudioControl section={section} sectionAudio={sectionAudio} />
      {records(section.content.lines).map((line, index) => {
        const hasSpeaker = Boolean(text(line.speaker));
        const hanzi = text(line.hanzi);
        const suppliedTranslation = text(line.translation) ?? text(line.english);
        const learningTranslation =
          !suppliedTranslation && hanzi ? text(translations?.[hanzi]) : undefined;
        return (
          <div
            className={`py-3.5 px-3 border-b-0 rounded-(--radius-control) dialogue-line${hasSpeaker ? " has-speaker" : ""}`}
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
                <LearningTranslation as="div" lang="en">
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

function ExerciseSection({ section, lessonNumber, translations, learning }: Props) {
  const t = useT();
  const resolvedLessonNumber = lessonNumber ?? lessonNumberOf(section.id);
  const instructions = text(section.content.instructions);
  const sectionContext = section.title?.en ?? section.title?.zh ?? section.id;
  return (
    <>
      {instructions ? <p className="source-prose mb-4">{instructions}</p> : null}
      {records(section.content.exercises).map((exercise, index) => {
        const exerciseId = text(exercise.id);
        const heading =
          exercise.number !== undefined
            ? t("Exercise {number}", { number: String(exercise.number) })
            : t("Source exercise");
        const contextLabel = `${sectionContext} · ${exercise.number !== undefined ? heading : `${heading} ${index + 1}`}`;
        return (
          <div
            className={exerciseCardClass}
            key={exerciseId ?? index}
            id={exerciseId ? `source-${exerciseId}` : undefined}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="m-0!">{heading}</h3>
              {exerciseId && resolvedLessonNumber !== null ? (
                <Button asChild variant="secondary" size="sm">
                  <Link href={practiseHref(resolvedLessonNumber, exerciseId)}>
                    <T>Practise this</T>
                    <Icon name="arrow" />
                  </Link>
                </Button>
              ) : null}
            </div>
            <SourceContent
              context={contextLabel}
              pronunciation
              presentation={learning ? "learning" : "source"}
              value={{ ...printedExerciseContent(exercise), id: undefined }}
              translations={translations}
            />
            {!exerciseId ? (
              <Alert variant="info" className="mt-3">
                <T>This exercise has no canonical ID.</T>
              </Alert>
            ) : null}
          </div>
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
          <h3><T>Practice characters</T></h3>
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

function ClassroomActivitySection({ section, translations, learning }: Props) {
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

function SummarySection({ section, translations, learning }: Props) {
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

function OtherSection({ section, translations, learning }: Props) {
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
      translations={props.translations}
    />
  );
}
