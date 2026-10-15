"use client";
import { useRef, useState } from "react";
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
  Sheet,
  SheetContent,
  SheetClose,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { SourceDetails } from "@/components/lessons/SourceDetails";
import { SoundButton } from "@/components/express/Pronunciation";
import { CharacterPracticeLinks, StudyActions, WritingBadge, WritingCue, WritingLegend } from "@/components/progress/StudyProgress";
import { getWordWritingStatus, useWritingProgress } from "@/lib/progress/writing";
import { useStudyMarks } from "@/lib/progress/study-marks";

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
  const selected = activeId ? (entries.find((entry) => String(entry.id) === activeId) ?? null) : null;
  function setSelected(entry: SourceObject | null) {
    const id = entry?.id === undefined ? null : String(entry.id);
    if (controlled) onSelectedChange(id);
    else setOpenId(id);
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
      {!pronunciation && entries.length > 0 && <details className="writing-status-key"><summary>Writing status key</summary><WritingLegend /></details>}
      <div>
        {entries.map((entry, index) => {
          const measureWords = strings(entry.measure_words);
          return (
            <div key={text(entry.id) ?? index} className={[
              "vocabulary-entry",
              layout === "stacked" ? "vocabulary-stacked" : "",
              pronunciation ? layout === "stacked" ? "express-word-row" : "pronunciation-columns" : "",
            ].filter(Boolean).join(" ")}>
            <button
              type="button"
              className="vocab-row"
              ref={(node) => {
                if (node && String(entry.id) === activeId) trigger.current = node;
              }}
              onClick={(event) => {
                trigger.current = event.currentTarget;
                setSelected(entry);
                notify("");
              }}
              aria-label={`Explore ${text(entry.hanzi) ?? "source vocabulary entry"}`}
            >
              <span lang="zh-Hans" className="zh">
                {text(entry.hanzi) ?? "Word not supplied"}
              </span>
              {text(entry.pinyin) ? (
                <span className="pinyin">{text(entry.pinyin)}</span>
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
            </button>
            {pronunciation && text(entry.hanzi) ? <SoundButton id={String(entry.id)} hanzi={String(entry.hanzi)} /> : null}
            {text(entry.id) && <StudyActions compact id={String(entry.id)} label={text(entry.hanzi) ?? "vocabulary entry"} mark={marks[String(entry.id)]} unavailable={study.isLoading || Boolean(study.error)} />}
            </div>
          );
        })}
      </div>
      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <SheetContent
          side="bottom"
          className="vocabulary-sheet"
          showCloseButton={false}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
        >
          <SheetClose asChild>
            <Button variant="ghost" size="icon" className="sheet-close" aria-label="Close vocabulary">
              <Icon name="close" />
            </Button>
          </SheetClose>
          <SheetTitle className="sheet-title" lang="zh-Hans">
            {text(selected?.hanzi) ?? "Vocabulary"}
          </SheetTitle>
          {pronunciation && text(selected?.hanzi) && <SoundButton id={`vocabulary-sheet:${selected?.id}`} hanzi={String(selected?.hanzi)} />}
          <SheetDescription className="pinyin">
            {text(selected?.pinyin) ?? "Printed pinyin not supplied"}
          </SheetDescription>
          <p className="meaning">
            {text(object(selected?.definitions).en) ??
              "Meaning not supplied in the source."}
          </p>
          {selectedMeasureWords.length ? (
            <p className="meaning">
              Measure words: <span lang="zh-Hans">{selectedMeasureWords.join(" / ")}</span>
            </p>
          ) : null}
          {strings(selected?.part_of_speech).length ? (
            <p className="small muted">
              {strings(selected?.part_of_speech).join(", ")}
            </p>
          ) : null}
          <h3>Practice one character</h3>
          <WritingBadge status={getWordWritingStatus(text(selected?.hanzi) ?? "", progress)} />
          <CharacterPracticeLinks word={text(selected?.hanzi) ?? ""} sourceId={text(selected?.id)} returnTo={returnTo} />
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
            <Button asChild variant="link"><a href={sourceLinks[String(selected.id)]}>Open original source</a></Button>
          ) : null}
          {records(selected?.source_occurrences).length ? <div className="vocabulary-occurrences">
            <h3>In your lessons</h3>
            {records(selected?.source_occurrences).map((occurrence) => {
              const title = text(occurrence.lesson_title);
              return <Button asChild variant="link" key={String(occurrence.id)}>
                <a href={`/lessons/${occurrence.lesson_number}#${occurrence.section_id}`}>
                  {title ? <><span lang="zh-Hans">{title}</span> · Lesson {String(occurrence.lesson_number)}</> : `Lesson ${String(occurrence.lesson_number)}`}
                </a>
              </Button>;
            })}
          </div> : null}
          <SourceDetails
            source={object(selected?.source)}
            verification={object(selected?.verification)}
            id={text(selected?.id)}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
