"use client";
import { corpusUrl } from "@/lib/corpus/urls";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { object, records, text, characters, type SourceObject, isHanzi } from "@/lib/corpus/content";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { CharacterPicker } from "./CharacterPicker";
import { PracticeGoal } from "./PracticeGoal";
import type { CharacterSource } from "@/lib/corpus/repository";
import type { CharacterChoice } from "@/lib/writing/character-options";
import { Icon } from "@/components/layout/Icon";
import { useRouter, useSearchParams } from "next/navigation";
import { readReturnPath, returnLabel } from "@/lib/navigation/return-context";
import { useWritingProgress } from "@/lib/progress/writing";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { StudyActions, WritingBadge } from "@/components/progress/StudyProgress";
import {
  DevicePronunciationProvider,
  PronunciationNotice,
  SoundButton,
} from "@/components/pronunciation/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { useStudyDestination } from "@/lib/navigation/use-study-destination";
import { writingHref } from "@/lib/navigation/return-context";
import { StrokePractice } from "./StrokePracticeLazy";
import { cn } from "cn";
import { useT, useStableT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { isCanonicalId } from "@/lib/corpus/ids";

const practiceNavClass = "grid [grid-template-columns:44px_minmax(0,_1fr)_44px] gap-2 items-end mb-3.5";

const writingSummaryClass =
  "flex items-center flex-wrap gap-2 justify-between mt-0 mb-1.5 mx-0 gap-x-1.5 gap-y-0";
type Selection = CharacterChoice;
function subscribeToLocation(notify: () => void) {
  window.addEventListener("popstate", notify);
  return () => window.removeEventListener("popstate", notify);
}
function currentReturnPath() {
  return readReturnPath(new URLSearchParams(window.location.search));
}
/** The query this page last wrote itself when the learner chose a character. */
let ownQuery: string | null = null;
/**
 * The practice view reads its character and source from the URL once, so a
 * client navigation to another writing URL starts a fresh view. The page's
 * own URL updates, made as the learner picks characters, keep the view.
 */
export function WritingPage() {
  const query = useSearchParams().toString();
  const [view, setView] = useState({ query, generation: 0 });
  if (view.query !== query)
    setView({
      query,
      generation: query === ownQuery ? view.generation : view.generation + 1,
    });
  return <WritingPractice key={view.generation} />;
}
function WritingPractice() {
  const t = useT();
  const tStable = useStableT();
  const router = useRouter();
  const [selected, setSelected] = useState<Selection | null>(null);
  const [choices, setChoices] = useState<Selection[]>([]);
  const writing = useWritingProgress([
    ...choices.map((choice) => choice.character),
    ...(selected ? [selected.character] : []),
  ]);
  const study = useStudyMarks([
    ...choices.map((choice) => `character:${choice.character}`),
    ...(selected ? [`character:${selected.character}`] : []),
  ]);
  // The server snapshot also governs the first hydration render.
  const returnTo = useSyncExternalStore(subscribeToLocation, currentReturnPath, () => null);
  const [notice, setNotice] = useState<{ text: string; tone: "info" | "warning" | "error" }>(() => ({
    text: tStable("Loading characters from your source vocabulary…"),
    tone: "info",
  }));
  const destinationError = useStudyDestination(
    selected
      ? {
          id: "writing",
          href: writingHref(selected.character, {
            sourceId: selected.sourceItemId,
            returnTo: returnTo ?? undefined,
          }),
          label: t("Character writing practice"),
          itemId: `character:${selected.character}`,
        }
      : null,
  );
  const progressError = writing.error ?? study.error;
  useEffect(() => {
    let active = true;
    const abort = new AbortController();
    const query = new URLSearchParams(window.location.search);
    const character = query.get("character");
    const source = query.get("source");
    // Independent of the source item lookup below, so start it right away.
    const charactersRequest = fetch(corpusUrl.characters, {
      signal: abort.signal,
    }).catch(() => null);
    void (async () => {
      const contextual: Selection[] = [];
      if (character && isHanzi(character)) {
        let sourceRecord: SourceObject | undefined;
        let directRevision: string | undefined;
        if (source && isCanonicalId(source)) {
          try {
            const result = await fetch(corpusUrl.item(source), {
              signal: abort.signal,
            });
            if (result.ok) {
              const envelope = object(await result.json());
              sourceRecord = object(envelope.data);
              directRevision = text(envelope.corpus_revision);
            }
          } catch {
            /* Free writing remains available without claiming an unresolved source link. */
          }
        }
        const ownsCharacter =
          sourceRecord &&
          (characters(text(sourceRecord.hanzi) ?? "").includes(character) ||
            records(object(sourceRecord.content).practice_characters).some(
              (entry) => entry.character === character,
            ));
        if (active)
          setSelected({
            character,
            sources: [],
            sourceItemId: ownsCharacter ? (source ?? undefined) : undefined,
            revision: directRevision,
            sourceWord: ownsCharacter ? text(sourceRecord?.hanzi) : undefined,
            printedPinyin: ownsCharacter ? text(sourceRecord?.pinyin) : undefined,
          });
        if (ownsCharacter && sourceRecord) {
          const word = text(sourceRecord.hanzi);
          const ordered = word
            ? characters(word)
            : records(object(sourceRecord.content).practice_characters).flatMap((entry) =>
                characters(text(entry.character) ?? ""),
              );
          for (const character of ordered)
            contextual.push({
              character,
              sources: [],
              sourceItemId: source ?? undefined,
              revision: directRevision,
              sourceWord: word,
              printedPinyin: text(sourceRecord.pinyin),
            });
        }
      }
      // One selection per character, in lesson order, from the corpus
      // character index. The contextual source word leads the list.
      const eligible: Selection[] = [...contextual];
      const seen = new Set(contextual.map((choice) => choice.character));
      const response = await charactersRequest;
      if (abort.signal.aborted) return;
      if (!response?.ok) {
        if (active) {
          setNotice({ text: tStable("Source characters need a connection. Reconnect and try again."), tone: "error" });
        }
        return;
      }
      const envelope = object(await response.json());
      const resultRevision = text(envelope.corpus_revision);
      for (const record of records(envelope.data)) {
        const character = text(record.character);
        if (!character) continue;
        const sources = records(record.sources).flatMap((source): CharacterSource[] =>
          text(source.id) && text(source.hanzi) && typeof source.lesson_number === "number"
            ? [
                {
                  id: String(source.id),
                  hanzi: String(source.hanzi),
                  pinyin: text(source.pinyin),
                  english: text(source.english),
                  lesson_number: source.lesson_number,
                },
              ]
            : [],
        );
        if (seen.has(character)) {
          const contextualChoice = eligible.find((choice) => choice.character === character);
          if (contextualChoice) contextualChoice.sources = sources;
          continue;
        }
        seen.add(character);
        eligible.push({
          character,
          sources,
          sourceItemId: text(record.id),
          sourceWord: text(record.hanzi),
          printedPinyin: text(record.pinyin),
          revision: resultRevision,
        });
      }
      if (active) {
        setChoices(eligible);
        if (!character && eligible[0]) setSelected(eligible[0]);
        setNotice({ text: eligible.length ? "" : tStable("No source characters are available."), tone: "warning" });
      }
    })().catch(() => {
      if (active) {
        setNotice({ text: tStable("Source characters need a connection. Reconnect and try again."), tone: "error" });
      }
    });
    return () => {
      active = false;
      abort.abort();
    };
  }, [tStable]);
  const index = choices.findIndex((choice) => choice.character === selected?.character);
  function choose(choice: Selection) {
    setSelected(choice);
    const href = writingHref(choice.character, {
      sourceId: choice.sourceItemId,
      returnTo: returnTo ?? undefined,
    });
    ownQuery = new URL(href, window.location.origin).searchParams.toString();
    window.history.replaceState(null, "", href);
  }
  return (
    <DevicePronunciationProvider
      scope={`writing:${selected?.character ?? ""}:${selected?.sourceItemId ?? ""}`}
    >
      <div className="max-w-145 writing-page">
        <div className="mb-7.5 page-intro">
          {returnTo ? (
            <Button asChild variant="link">
              <a
                href={returnTo}
                onClick={(event) => {
                  event.preventDefault();
                  const referrer = document.referrer ? new URL(document.referrer) : null;
                  if (
                    referrer?.origin === window.location.origin &&
                    `${referrer.pathname}${referrer.search}${referrer.hash}` === returnTo &&
                    window.history.length > 1
                  )
                    router.back();
                  else router.replace(returnTo);
                }}
              >
                <Icon name="back" />
                {returnLabel(returnTo)}
              </a>
            </Button>
          ) : null}
          <h1><T>Writing practice</T></h1>
        </div>
        <PracticeGoal />
        {selected && (
          <div className={cn(writingSummaryClass, "writing-summary")} aria-live="polite">
            <div className="flex items-center gap-2 min-w-0 pronunciation-heading">
              <span className="zh" lang="zh-Hans">
                {selected.character}
              </span>
              <SoundButton id={`writing-character:${selected.character}`} hanzi={selected.character} />
              {selected.sourceWord ? (
                <>
                  <p className="small muted m-0">
                    <span lang="zh-Hans">{selected.sourceWord}</span>
                    {selected.printedPinyin ? (
                      <span className="pinyin">
                        {" "}
                        · <PinyinText>{selected.printedPinyin}</PinyinText>
                      </span>
                    ) : null}
                  </p>
                  <SoundButton
                    id={`writing-word:${selected.sourceItemId ?? selected.sourceWord}`}
                    hanzi={selected.sourceWord}
                  />
                </>
              ) : null}
            </div>
            <WritingBadge status={writing.progress[selected.character] ?? "neutral"} />
            <StudyActions
              compact
              id={`character:${selected.character}`}
              label={selected.character}
              mark={study.marks[`character:${selected.character}`]}
              unavailable={study.isLoading || Boolean(study.error)}
            />
          </div>
        )}
        {choices.length ? (
          <div className={cn(practiceNavClass, "practice-nav")}>
            <Button
              variant="secondary"
              size="icon"
              aria-label={t("Previous character")}
              disabled={index <= 0}
              onClick={() => choose(choices[index - 1])}
            >
              <Icon name="previous" />
            </Button>
            <CharacterPicker
              choices={choices}
              selected={selected}
              onChoose={choose}
              progress={writing.progress}
              marks={study.marks}
              marksLoading={study.isLoading}
              marksError={Boolean(study.error)}
            />
            <Button
              variant="secondary"
              size="icon"
              aria-label={t("Next character")}
              disabled={index < 0 || index >= choices.length - 1}
              onClick={() => choose(choices[index + 1])}
            >
              <Icon name="next" />
            </Button>
          </div>
        ) : null}
        <PronunciationNotice />
        {destinationError ? <Alert variant="error">{t(destinationError)}</Alert> : null}
        {progressError ? (
          <Alert variant="error">
            {t(progressError)}
            <Button
              variant="secondary"
              onClick={() => {
                writing.retry();
                study.retry();
              }}
            >
              <T>Retry reading progress</T>
            </Button>
          </Alert>
        ) : null}
        {notice.text ? (
          <Alert variant={notice.tone} role={notice.tone === "error" ? undefined : "status"}>
            {notice.text}
          </Alert>
        ) : null}
        {selected ? (
          <StrokePractice
            character={selected.character}
            sourceItemId={selected.sourceItemId}
            revision={selected.revision}
          />
        ) : (
          <Button asChild>
            <Link href="/lessons"><T>Choose a lesson</T></Link>
          </Button>
        )}
      </div>
    </DevicePronunciationProvider>
  );
}
