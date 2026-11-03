"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  object,
  text,
  strings,
  characters,
  records,
  type SourceObject,
} from "@/lib/corpus/content";
import { Icon } from "@/components/layout/Icon";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import {
  SheetContent,
  SheetClose,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { StudySheet as Sheet } from "@/components/ui/study-sheet";
import { SourceDetails } from "@/components/lessons/SourceDetails";
import { SoundButton } from "@/components/express/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { CharacterPracticeLinks, StudyActions, WritingBadge, WritingCue, WritingStatusKey } from "@/components/progress/StudyProgress";
import { getWordWritingStatus, useWritingProgress } from "@/lib/progress/writing";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { StrokePractice } from "@/components/writing/StrokePracticeLazy";

export type VocabularyProgress = {
  writing: ReturnType<typeof useWritingProgress>;
  study: ReturnType<typeof useStudyMarks>;
};
type VocabularyProps = {
  entries: SourceObject[];
  revision: string;
  pronunciation?: boolean;
  /** Stacked search/Express rows or the lesson reader's desktop columns. */
  layout?: "columns" | "stacked";
  sourceLinks?: Record<string, string>;
  /** Same-origin return destination for practice links opened from this list. */
  returnTo?: string;
  /** When provided, the open entry is controlled by the caller (for URL restore). */
  selectedId?: string | null;
  onSelectedChange?: (id: string | null) => void;
};

export function VocabularyList({ progressSnapshot, ...props }: VocabularyProps & { progressSnapshot?: VocabularyProgress }) {
  return progressSnapshot
    ? <VocabularyRows {...props} snapshot={progressSnapshot} />
    : <ConnectedVocabularyList {...props} />;
}

function ConnectedVocabularyList(props: VocabularyProps) {
  const writing = useWritingProgress(props.entries.flatMap((entry) => characters(text(entry.hanzi) ?? "")));
  const study = useStudyMarks(props.entries.flatMap((entry) => text(entry.id) ? [String(entry.id)] : []));
  return <VocabularyRows {...props} snapshot={{ writing, study }} />;
}

function VocabularyRows({
  entries,
  revision,
  pronunciation = false,
  layout = pronunciation ? "stacked" : "columns",
  sourceLinks = {},
  returnTo,
  selectedId,
  onSelectedChange,
  snapshot: { writing, study },
}: VocabularyProps & { snapshot: VocabularyProgress }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const controlled = onSelectedChange !== undefined;
  const activeId = controlled ? (selectedId ?? null) : openId;
  const activeEntry = activeId ? (entries.find((entry) => String(entry.id) === activeId) ?? null) : null;
  // URL/selection state closes immediately; rendered content lives until Radix
  // finishes its presence phase, including when motion is disabled.
  const [selected, retainEntry] = useState(activeEntry);
  if (activeEntry && activeEntry !== selected) retainEntry(activeEntry);
  // Writing practice opens inside the sheet; it belongs to one word and ends with it.
  const [practice, setPractice] = useState<{ id: string; character: string } | null>(null);
  const practiceCharacter = practice && practice.id === String(selected?.id) ? practice.character : null;
  function setSelected(entry: SourceObject | null) {
    setPractice(null);
    const id = entry?.id === undefined ? null : String(entry.id);
    if (controlled) onSelectedChange(id);
    else setOpenId(id);
  }
  // Radix's dialog attaches its document Escape listener in a mount effect
  // after the open commit. An Escape pressed between the row click and that
  // commit is lost and the sheet wedges open. This guard covers only that
  // window: it closes on the first Escape until the committed `open` state
  // takes over (checked on every render).
  const pendingOpen = useRef(false);
  const guardRef = useRef<((event: KeyboardEvent) => void) | null>(null);
  useEffect(() => {
    if (activeEntry) return;
    pendingOpen.current = false;
    if (guardRef.current) {
      document.removeEventListener("keydown", guardRef.current, true);
      guardRef.current = null;
    }
  }, [activeEntry]);
  useEffect(() => () => {
    if (guardRef.current) document.removeEventListener("keydown", guardRef.current, true);
  }, []);
  function guardPendingEscape(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (!pendingOpen.current) return;
    pendingOpen.current = false;
    event.preventDefault();
    document.removeEventListener("keydown", guardPendingEscape, true);
    guardRef.current = null;
    setSelected(null);
  }
  function openSheet(entry: SourceObject) {
    pendingOpen.current = true;
    if (guardRef.current) document.removeEventListener("keydown", guardRef.current, true);
    document.addEventListener("keydown", guardPendingEscape, true);
    guardRef.current = guardPendingEscape;
    setSelected(entry);
    notify("");
  }
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const { progress } = writing;
  const { marks } = study;
  const notify = (value: string, error = false) => {
    setFailed(error);
    setMessage(value);
  };
  const trigger = useRef<HTMLButtonElement | null>(null);
  async function enroll() {
    if (!selected || !text(selected.id) || !text(selected.hanzi)) return;
    const itemRevision = revision;
    if (!/^[a-f0-9]{64}$/.test(itemRevision)) {
      notify(
        "The source revision is unavailable. Reopen the entry from a lesson or retry while online.",
        true,
      );
      return;
    }
    try {
      const { enrollVocabulary } = await import("@/lib/review/fsrs");
      const existing = await db.reviewCards.get(
        `vocab:${selected.id}:recognition`,
      );
      if (existing && existing.corpusRevision !== itemRevision) {
        notify(
          "This card was saved from a different corpus revision. Its saved meaning is retained; review it before replacing.",
          true,
        );
        return;
      }
      const added = await enrollVocabulary(
        {
          id: String(selected.id),
          hanzi: String(selected.hanzi),
          pinyin: text(selected.pinyin),
          meaning: text(object(selected.definitions).en),
        },
        itemRevision,
      );
      notify(
        added
          ? "Added to your vocabulary review."
          : "This entry is already in your review.",
      );
    } catch {
      notify(
        "This device could not save the review card. Check browser storage and retry.",
        true,
      );
    }
  }
  const selectedMeasureWords = strings(selected?.measure_words);
  return (
    <>
      {(writing.error || study.error) && <Alert variant="error">{writing.error ?? study.error}<Button variant="secondary" onClick={() => { writing.retry(); study.retry(); }}>Retry reading progress</Button></Alert>}
      {!pronunciation && entries.length > 0 && <WritingStatusKey />}
      <div>
        {entries.map((entry, index) => {
          const measureWords = strings(entry.measure_words);
          return (
            <div key={text(entry.id) ?? index} id={text(entry.id) ? `source-${entry.id}` : undefined} data-study-item={text(entry.id)} className={[
              "vocabulary-entry",
              layout === "stacked" ? "vocabulary-stacked" : "",
              pronunciation ? layout === "stacked" ? "express-word-row" : "pronunciation-columns" : "",
            ].filter(Boolean).join(" ")}>
            <Button
              type="button"
              variant="ghost"
              className="vocab-row"
              ref={(node) => {
                if (node && String(entry.id) === activeId) trigger.current = node;
              }}
              onClick={(event) => {
                trigger.current = event.currentTarget;
                openSheet(entry);
              }}
              aria-label={`Explore ${text(entry.hanzi) ?? "source vocabulary entry"}`}
            >
              <span lang="zh-Hans" className="zh">
                {text(entry.hanzi) ?? "Word not supplied"}
              </span>
              {text(entry.pinyin) ? (
                <span className="pinyin"><PinyinText>{text(entry.pinyin)}</PinyinText></span>
              ) : (
                <span className="small muted">Pinyin not supplied</span>
              )}
              <Icon name="arrow" />
              <span className="vocab-context">
                {text(object(entry.definitions).en) ? (
                  <span className="meaning">{text(object(entry.definitions).en)}</span>
                ) : pronunciation ? (
                  <span className="meaning muted">Meaning not supplied</span>
                ) : null}
                {pronunciation && entry.group === "proper_name" ? <span className="small muted">Proper name</span> : null}
                {measureWords.length ? (
                  <span className="vocab-measure-words">
                    Measure words: <span lang="zh-Hans">{measureWords.join(" / ")}</span>
                  </span>
                ) : null}
                <WritingCue status={getWordWritingStatus(text(entry.hanzi) ?? "", progress)} />
                {records(entry.source_occurrences).length > 1 && <span className="small muted">{records(entry.source_occurrences).length} source occurrences</span>}
              </span>
            </Button>
            {pronunciation && text(entry.hanzi) ? <SoundButton id={String(entry.id)} hanzi={String(entry.hanzi)} /> : null}
            {text(entry.id) && <StudyActions compact id={String(entry.id)} label={text(entry.hanzi) ?? "vocabulary entry"} mark={marks[String(entry.id)]} unavailable={study.isLoading || Boolean(study.error)} />}
            </div>
          );
        })}
      </div>
      <Sheet
        open={activeEntry !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        onEscapeKeyDown={() => {
          // The sheet's Escape bridge covers the mount window that Radix's own
          // DismissableLayer listener misses, so Escape during the entrance
          // animation still closes the sheet.
          setSelected(null);
        }}
      >
        <SheetContent
          side="bottom"
          className="vocabulary-sheet"
          showCloseButton={false}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (activeEntry) return;
            retainEntry(null);
            trigger.current?.focus();
          }}
        >
          <SheetClose asChild>
            <Button variant="ghost" size="icon" className="sheet-close" aria-label="Close vocabulary">
              <Icon name="close" />
            </Button>
          </SheetClose>
          <div className="sheet-head">
            <SheetTitle className="sheet-title" lang="zh-Hans">
              {text(selected?.hanzi) ?? "Vocabulary"}
            </SheetTitle>
            <SheetDescription className="pinyin sheet-pinyin">
              {text(selected?.pinyin) ? <PinyinText>{text(selected?.pinyin)}</PinyinText> : "Printed pinyin not supplied"}
            </SheetDescription>
            {pronunciation && text(selected?.hanzi) && <SoundButton id={`vocabulary-sheet:${selected?.id}`} hanzi={String(selected?.hanzi)} />}
          </div>
          <p className="meaning">
            {text(object(selected?.definitions).en) ??
              "Meaning not supplied in the source."}
          </p>
          {selectedMeasureWords.length || strings(selected?.part_of_speech).length ? (
            <p className="small muted vocab-meta">
              {selectedMeasureWords.length ? (
                <>Measure words: <span lang="zh-Hans">{selectedMeasureWords.join(" / ")}</span></>
              ) : null}
              {selectedMeasureWords.length && strings(selected?.part_of_speech).length ? " · " : null}
              {strings(selected?.part_of_speech).join(", ")}
            </p>
          ) : null}
          {practiceCharacter ? (
            <div className="sheet-writing">
              <Button variant="ghost" autoFocus onClick={() => setPractice(null)}>
                <Icon name="back" />Back to word
              </Button>
              <StrokePractice
                key={practiceCharacter}
                character={practiceCharacter}
                sourceItemId={text(selected?.id)}
                allowEnrollment={false}
              />
            </div>
          ) : (
            <>
          <div className="sheet-practice">
            <h3>Practice one character</h3>
            <div className="sheet-practice-row">
              <WritingBadge status={getWordWritingStatus(text(selected?.hanzi) ?? "", progress)} />
              <CharacterPracticeLinks word={text(selected?.hanzi) ?? ""} sourceId={text(selected?.id)} returnTo={returnTo} onPractice={(character) => setPractice({ id: String(selected?.id), character })} />
            </div>
          </div>
          {text(selected?.id) ? (
            <Button variant="secondary" onClick={enroll}>
              Add to vocabulary review
            </Button>
          ) : (
            <p className="small muted">
              This source entry has no canonical ID; review enrollment is
              unavailable.
            </p>
          )}
          {message ? (
            <Alert
              variant={failed ? "error" : "success"}
              role={failed ? undefined : "status"}
            >
              {message}
            </Alert>
          ) : null}
          {selected && sourceLinks[String(selected.id)] ? (
            <Button asChild variant="link"><Link href={sourceLinks[String(selected.id)]}>Open original source</Link></Button>
          ) : null}
          {records(selected?.source_occurrences).length ? <div className="vocabulary-occurrences">
            <h3>In your lessons</h3>
            {records(selected?.source_occurrences).map((occurrence) => {
              const title = text(occurrence.lesson_title);
              return <Button asChild variant="link" key={String(occurrence.id)}>
                <Link prefetch={false} href={`/lessons/${occurrence.lesson_number}?view=source#source-${occurrence.id}`}>
                  {title ? <><span lang="zh-Hans">{title}</span> · Lesson {String(occurrence.lesson_number)}</> : `Lesson ${String(occurrence.lesson_number)}`}
                </Link>
              </Button>;
            })}
          </div> : null}
            </>
          )}
          {practiceCharacter ? null : (
            <SourceDetails
              source={object(selected?.source)}
              verification={object(selected?.verification)}
              id={text(selected?.id)}
            />
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
