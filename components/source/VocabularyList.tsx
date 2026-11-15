"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { object, text, strings, characters, records, type SourceObject } from "@/lib/corpus/content";
import { Icon } from "@/components/layout/Icon";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { SheetContent, SheetClose, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { StudySheet as Sheet } from "@/components/ui/study-sheet";
import { SourceDetails } from "@/components/source/SourceDetails";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import {
  CharacterPracticeLinks,
  StudyActions,
  WritingBadge,
  WritingCue,
  WritingStatusKey,
} from "@/components/progress/StudyProgress";
import { getWordWritingStatus, useWritingProgress } from "@/lib/progress/writing";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { StrokePractice } from "@/components/writing/StrokePracticeLazy";
import { cn } from "cn";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { lessonSourceHref } from "@/lib/corpus/ids";

const sheetCloseClass =
  "absolute right-4 top-4 min-w-11 min-h-11 border-0 bg-transparent text-primary inline-flex items-center justify-center p-0";

const sheetWritingClass = "mt-1 grid [grid-template-columns:repeat(6,_minmax(0,_1fr))] gap-1.5";

const vocabularyEntryClass =
  "flex items-center gap-2 border-b border-b-vocabulary-border min-w-0 last:border-b-0 [transition:background-color_var(--motion-feedback)_var(--motion-ease-out)] hover:bg-vocabulary-hover [transition-property:background-color,_border-color,_color,_opacity,_transform]";

const vocabularySheetClass =
  "fixed bottom-0 left-0 right-0 bg-card z-[51] pt-7.5 pb-[max(32px,_env(safe-area-inset-bottom))] px-6 rounded-none max-h-[85dvh] overflow-auto [animation:sheet-in_var(--motion-sheet-enter)_var(--motion-ease-out)_both] block border-0 [box-shadow:none] data-[state=closed]:[animation-name:sheet-out] data-[state=closed]:[animation-duration:var(--motion-sheet-exit)] data-[state=closed]:[animation-timing-function:var(--motion-ease-in)] data-[state=closed]:pointer-events-none md:left-[50%] md:right-auto md:bottom-7.5 md:w-[min(500px,_calc(100vw_-_48px))] md:[transform:translateX(-50%)] md:rounded-(--radius) md:[animation:sheet-in-desktop_var(--motion-sheet-enter)_var(--motion-ease-out)_both] md:data-[state=closed]:[animation-name:sheet-out-desktop] md:data-[state=closed]:[animation-duration:var(--motion-sheet-exit)] md:data-[state=closed]:[animation-timing-function:var(--motion-ease-in)]";

const vocabularyStackedClass = "flex items-center gap-2 border-b border-b-vocabulary-border last:border-b-0";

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

export function VocabularyList({
  progressSnapshot,
  ...props
}: VocabularyProps & { progressSnapshot?: VocabularyProgress }) {
  return progressSnapshot ? (
    <VocabularyRows {...props} snapshot={progressSnapshot} />
  ) : (
    <ConnectedVocabularyList {...props} />
  );
}

function ConnectedVocabularyList(props: VocabularyProps) {
  const writing = useWritingProgress(props.entries.flatMap((entry) => characters(text(entry.hanzi) ?? "")));
  const study = useStudyMarks(props.entries.flatMap((entry) => (text(entry.id) ? [String(entry.id)] : [])));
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
  const t = useT();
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
  useEffect(
    () => () => {
      if (guardRef.current) document.removeEventListener("keydown", guardRef.current, true);
    },
    [],
  );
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
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);
  const { progress } = writing;
  const { marks } = study;
  const notify = (value: string, error = false) => setNotice(value ? { text: value, failed: error } : null);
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
      const existing = await db.reviewCards.get(`vocab:${selected.id}:recognition`);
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
      notify(added ? t("Added to your vocabulary review.") : t("This entry is already in your review."));
    } catch {
      notify("This device could not save the review card. Check browser storage and retry.", true);
    }
  }
  const selectedMeasureWords = strings(selected?.measure_words);
  const progressError = writing.error ?? study.error;
  return (
    <>
      {progressError && (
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
      )}
      {!pronunciation && entries.length > 0 && <WritingStatusKey />}
      <div>
        {entries.map((entry, index) => {
          const measureWords = strings(entry.measure_words);
          const hanziText = text(entry.hanzi) ?? t("Word not supplied");
          const pinyinText = text(entry.pinyin);
          const rowLabel = pinyinText
            ? `${hanziText}, ${pinyinText} — ${t("open details")}`
            : `${hanziText} — ${t("open details")}`;
          return (
            <div
              key={text(entry.id) ?? index}
              id={text(entry.id) ? `source-${entry.id}` : undefined}
              data-study-item={text(entry.id)}
              className={[
                cn(vocabularyEntryClass, "vocabulary-entry"),
                layout === "stacked" ? cn(vocabularyStackedClass, "vocabulary-stacked") : "",
                pronunciation ? (layout === "stacked" ? "express-word-row" : "pronunciation-columns") : "",
              ]
                .filter(Boolean)
                .join("  ")}
            >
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
                aria-label={rowLabel}
              >
                <span lang="zh-Hans" className="zh">
                  {hanziText}
                </span>
                {text(entry.pinyin) ? (
                  <span className="pinyin">
                    <PinyinText>{text(entry.pinyin)}</PinyinText>
                  </span>
                ) : (
                  <span className="small muted"><T>Pinyin not supplied</T></span>
                )}
                <Icon name="arrow" />
                <span className="vocab-context">
                  {text(object(entry.definitions).en) ? (
                    <span className="meaning">{text(object(entry.definitions).en)}</span>
                  ) : pronunciation ? (
                    <span className="meaning muted"><T>Meaning not supplied</T></span>
                  ) : null}
                  {pronunciation && entry.group === "proper_name" ? (
                    <span className="small muted"><T>Proper name</T></span>
                  ) : null}
                  {measureWords.length ? (
                    <span className="block mt-1 vocab-measure-words">
                      <T>Measure words:</T> <span lang="zh-Hans">{measureWords.join(" / ")}</span>
                    </span>
                  ) : null}
                  <WritingCue status={getWordWritingStatus(text(entry.hanzi) ?? "", progress)} />
                  {records(entry.source_occurrences).length > 1 && (
                    <span className="small muted">
                      <T params={{ count: records(entry.source_occurrences).length }}>{"{count} source occurrences"}</T>
                    </span>
                  )}
                </span>
              </Button>
              {pronunciation && text(entry.hanzi) ? (
                <SoundButton id={String(entry.id)} hanzi={String(entry.hanzi)} />
              ) : null}
              {text(entry.id) && (
                <StudyActions
                  compact
                  id={String(entry.id)}
                  label={text(entry.hanzi) ?? "vocabulary entry"}
                  mark={marks[String(entry.id)]}
                  unavailable={study.isLoading || Boolean(study.error)}
                />
              )}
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
          className={cn(vocabularySheetClass, "vocabulary-sheet")}
          showCloseButton={false}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (activeEntry) return;
            retainEntry(null);
            trigger.current?.focus();
          }}
        >
          <SheetClose asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn(sheetCloseClass, "sheet-close")}
              aria-label={t("Close vocabulary")}
            >
              <Icon name="close" />
            </Button>
          </SheetClose>
          <div className="flex items-baseline flex-wrap gap-y-0.5 gap-x-3 pr-11 mb-4 sheet-head">
            <SheetTitle
              className="text-(length:--type-lesson-title) mb-[5px] font-[450] pr-11 sheet-title"
              lang="zh-Hans"
            >
              {text(selected?.hanzi) ?? t("Vocabulary")}
            </SheetTitle>
            <SheetDescription className="pinyin sheet-pinyin">
              {text(selected?.pinyin) ? (
                <PinyinText>{text(selected?.pinyin)}</PinyinText>
              ) : (
                "Printed pinyin not supplied"
              )}
            </SheetDescription>
            {pronunciation && text(selected?.hanzi) && (
              <SoundButton id={`vocabulary-sheet:${selected?.id}`} hanzi={String(selected?.hanzi)} />
            )}
          </div>
          <p className="meaning">
            {text(object(selected?.definitions).en) ?? t("Meaning not supplied in the source.")}
          </p>
          {selectedMeasureWords.length || strings(selected?.part_of_speech).length ? (
            <p className="small muted m-0 vocab-meta">
              {selectedMeasureWords.length ? (
                <>
                  <T>Measure words:</T> <span lang="zh-Hans">{selectedMeasureWords.join(" / ")}</span>
                </>
              ) : null}
              {selectedMeasureWords.length && strings(selected?.part_of_speech).length ? " · " : null}
              {strings(selected?.part_of_speech).join(", ")}
            </p>
          ) : null}
          {practiceCharacter ? (
            <div className={cn(sheetWritingClass, "sheet-writing")}>
              <Button variant="ghost" autoFocus onClick={() => setPractice(null)}>
                <Icon name="back" />
                <T>Back to word</T>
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
              <div className="mt-6 sheet-practice">
                <h3><T>Practice one character</T></h3>
                <div className="flex items-center flex-wrap gap-y-2 gap-x-3 sheet-practice-row">
                  <WritingBadge status={getWordWritingStatus(text(selected?.hanzi) ?? "", progress)} />
                  <CharacterPracticeLinks
                    word={text(selected?.hanzi) ?? ""}
                    sourceId={text(selected?.id)}
                    returnTo={returnTo}
                    onPractice={(character) => setPractice({ id: String(selected?.id), character })}
                  />
                </div>
              </div>
              {text(selected?.id) ? (
                <Button variant="secondary" onClick={enroll}>
                  <T>Add to vocabulary review</T>
                </Button>
              ) : (
                <p className="small muted">
                  <T>This source entry has no canonical ID; review enrollment is unavailable.</T>
                </p>
              )}
              {notice ? (
                <Alert variant={notice.failed ? "error" : "success"} role={notice.failed ? undefined : "status"}>
                  {notice.text}
                </Alert>
              ) : null}
              {selected && sourceLinks[String(selected.id)] ? (
                <Button asChild variant="link">
                  <Link href={sourceLinks[String(selected.id)]}><T>Open original source</T></Link>
                </Button>
              ) : null}
              {records(selected?.source_occurrences).length ? (
                <div className="vocabulary-occurrences">
                  <h3><T>In your lessons</T></h3>
                  {records(selected?.source_occurrences).map((occurrence) => {
                    const title = text(occurrence.lesson_title);
                    return (
                      <Button asChild variant="link" key={String(occurrence.id)}>
                        <Link
                          prefetch={false}
                          href={lessonSourceHref(Number(occurrence.lesson_number), String(occurrence.id))}
                        >
                          {title ? (
                            <>
                              <span lang="zh-Hans">{title}</span> <T params={{ number: String(occurrence.lesson_number) }}>{"· Lesson {number}"}</T>
                            </>
                          ) : (
                            <T params={{ number: String(occurrence.lesson_number) }}>{"Lesson {number}"}</T>
                          )}
                        </Link>
                      </Button>
                    );
                  })}
                </div>
              ) : null}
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
