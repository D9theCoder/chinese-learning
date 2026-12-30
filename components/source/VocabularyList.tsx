"use client";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
import { object, text, strings, characters, records, type SourceObject } from "@/lib/corpus/content";
import { Icon } from "@/components/layout/Icon";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { SheetContent, SheetClose, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { StudySheet as Sheet } from "@/components/ui/study-sheet";
import { SourceDetails } from "@/components/source/SourceDetails";
import { SoundButton, usePronunciation } from "@/components/pronunciation/Pronunciation";
import { useAppPreferences } from "@/lib/storage/preferences";
import { PinyinText } from "@/components/ui/pinyin-text";
import {
  CharacterPracticeLinks,
  StudyActions,
  WritingBadge,
  WritingCue,
} from "@/components/progress/StudyProgress";
import { getWordWritingStatus, useWritingProgress } from "@/lib/progress/writing";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { StrokePractice } from "@/components/writing/StrokePracticeLazy";
import { cn } from "cn";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { lessonIdOf, lessonSourceHref } from "@/lib/corpus/ids";
import { partOfSpeechName } from "@/lib/corpus/part-of-speech";
import { prefetchExamples, VocabularyExamples } from "@/components/source/VocabularyExamples";
import { useCompactSheet, useSheetOverflow, useTrimmedExamples, wordSheetClass, wordSheetCloseClass, wordSheetWritingClass } from "@/components/source/sheet-layout";
import { lessonLabel } from "@/lib/lessons/books";
import { useInkStep } from "@/components/lessons/InkText";

function DockTitle({ className, ...props }: ComponentProps<"h2">) {
  return <h2 className={className} {...props} />;
}
function DockDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("m-0", className)} {...props} />;
}

const vocabularyEntryClass =
  "flex items-center gap-2 border-b border-b-vocabulary-border min-w-0 last:border-b-0";

const vocabularyStackedClass = "flex items-center gap-2 border-b border-b-vocabulary-border last:border-b-0";

/** The word's own lesson, which its examples are picked from first. */
function lessonOf(entry: SourceObject | null | undefined) {
  const id = text(entry?.id) ?? text(records(entry?.source_occurrences)[0]?.id);
  return (id && lessonIdOf(id)) || undefined;
}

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
  /** Wide search layout: the detail renders into this element beside the list instead of opening a sheet. */
  dockTarget?: HTMLElement | null;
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
  dockTarget = null,
  snapshot: { writing, study },
}: VocabularyProps & { snapshot: VocabularyProgress }) {
  const t = useT();
  const inkStep = useInkStep();
  const docked = dockTarget !== null;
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
  // Short phones page the sheet (word, examples, lessons) rather than scroll it.
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const sheetOverflow = useSheetOverflow(sheetRef, String(selected?.id ?? ""), !docked && !practiceCharacter);
  const compactViewport = useCompactSheet();
  const compact = (compactViewport || sheetOverflow) && !docked;
  const [sheetPage, setSheetPage] = useState<{ id: string; page: "examples" | "lessons" } | null>(null);
  const page = compact && sheetPage && sheetPage.id === String(selected?.id) ? sheetPage.page : "word";
  const trimExamples = useTrimmedExamples(sheetRef, page === "examples", String(selected?.id ?? ""));
  const [exampleCount, setExampleCount] = useState<{ id: string; count: number } | null>(null);
  const examplesAvailable = exampleCount?.id === String(selected?.id) ? exampleCount.count : 0;
  const reportExamples = useCallback(
    (count: number) => setExampleCount({ id: String(selected?.id), count }),
    [selected?.id],
  );
  function setSelected(entry: SourceObject | null) {
    // Reset on the way in only: a closing sheet keeps what it was showing.
    if (entry) {
      setPractice(null);
      setSheetPage(null);
    }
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
  // Settings > "Play a word when its sheet opens": speak once per opened word.
  const speech = usePronunciation();
  const autoPlay = useAppPreferences()?.autoPlayWord === true;
  const spokenFor = useRef<string | null>(null);
  useEffect(() => {
    const id = activeEntry ? String(activeEntry.id) : null;
    if (!id) {
      spokenFor.current = null;
      return;
    }
    if (!autoPlay || docked || spokenFor.current === id || !speech?.state.available) return;
    const hanzi = text(activeEntry?.hanzi);
    if (!hanzi) return;
    spokenFor.current = id;
    speech.speak(`vocabulary-sheet:${id}`, hanzi);
  }, [activeEntry, autoPlay, docked, speech]);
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
  const selectedPartsOfSpeech = strings(selected?.part_of_speech).map((value) => partOfSpeechName(value, t));
  const selectedOccurrences = records(selected?.source_occurrences);
  const selectedLessonId = lessonOf(selected);
  const selectedLessonHref = selected
    ? (sourceLinks[String(selected.id)] ??
      (selectedOccurrences[0] ? lessonSourceHref(String(selectedOccurrences[0].id)) : null))
    : null;
  const progressError = writing.error ?? study.error;
  const DetailTitle = docked ? DockTitle : SheetTitle;
  const DetailDescription = docked ? DockDescription : SheetDescription;
  const detail = (
    <>
      <div className="flex items-baseline flex-wrap gap-y-0.5 gap-x-3 pr-11 mb-4 sheet-head">
        <DetailTitle
          className="text-(length:--type-lesson-title) mb-[5px] font-[450] pr-11 sheet-title"
          lang="zh-Hans"
        >
          {text(selected?.hanzi) ?? t("Vocabulary")}
        </DetailTitle>
        <DetailDescription className="pinyin sheet-pinyin">
          {text(selected?.pinyin) ? (
            <PinyinText>{text(selected?.pinyin)}</PinyinText>
          ) : (
            "Printed pinyin not supplied"
          )}
        </DetailDescription>
        {selectedPartsOfSpeech.length || selectedMeasureWords.length ? (
          <span className="vocab-pos vocab-meta">
            {selectedPartsOfSpeech.join(", ")}
            {selectedPartsOfSpeech.length && selectedMeasureWords.length ? " · " : null}
            {selectedMeasureWords.length ? (
              <>
                <T>Measure words:</T> <span lang="zh-Hans">{selectedMeasureWords.join(" / ")}</span>
              </>
            ) : null}
          </span>
        ) : null}
        {pronunciation && text(selected?.hanzi) && (
          <SoundButton id={`vocabulary-sheet:${selected?.id}`} hanzi={String(selected?.hanzi)} />
        )}
      </div>
      {page === "word" ? (
        <p className="meaning m-0">
          {text(object(selected?.definitions).en) ?? t("Meaning not supplied in the source.")}
        </p>
      ) : null}
      {practiceCharacter ? (
        <div className={wordSheetWritingClass}>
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
          {page !== "word" ? (
            <Button variant="ghost" className="-mt-2" autoFocus onClick={() => setSheetPage(null)}>
              <Icon name="back" />
              <T>Back to word</T>
            </Button>
          ) : null}
          {text(selected?.hanzi) ? (
            <VocabularyExamples
              hanzi={String(selected?.hanzi)}
              lessonId={selectedLessonId}
              pronunciation={Boolean(pronunciation)}
              hidden={compact && page !== "examples"}
              tight={compact}
              limit={trimExamples ? 1 : undefined}
              onCount={reportExamples}
            />
          ) : null}
          {page === "word" ? (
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
              <div className="sheet-actions">
                {text(selected?.id) ? (
                  <Button variant="secondary" onClick={enroll}>
                    <T>Add to vocabulary review</T>
                  </Button>
                ) : (
                  <p className="small muted m-0">
                    <T>This source entry has no canonical ID; review enrollment is unavailable.</T>
                  </p>
                )}
                {selectedLessonHref ? (
                  <Button asChild variant="secondary">
                    <Link href={selectedLessonHref} prefetch={false} data-icon-host="">
                      <Icon name="book" size={18} />
                      <T>See in lesson</T>
                    </Link>
                  </Button>
                ) : null}
              </div>
              {notice ? (
                <Alert variant={notice.failed ? "error" : "success"} role={notice.failed ? undefined : "status"}>
                  {notice.text}
                </Alert>
              ) : null}
              {compact ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {examplesAvailable > 0 ? (
                    <Button variant="ghost" onClick={() => setSheetPage({ id: String(selected?.id), page: "examples" })}>
                      <T>Examples</T>
                    </Button>
                  ) : null}
                  {records(selected?.source_occurrences).length > 1 ? (
                    <Button variant="ghost" onClick={() => setSheetPage({ id: String(selected?.id), page: "lessons" })}>
                      <T>In your lessons</T>
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}
          {records(selected?.source_occurrences).length > 1 && (!compact || page === "lessons") ? (
            <div className="vocabulary-occurrences">
              <h3><T>In your lessons</T></h3>
              {records(selected?.source_occurrences).map((occurrence) => {
                const title = text(occurrence.lesson_title);
                return (
                  <Button asChild variant="link" key={String(occurrence.id)}>
                    <Link
                      prefetch={false}
                      href={lessonSourceHref(String(occurrence.id))}
                    >
                      {title ? (
                        <>
                          <span lang="zh-Hans">{title}</span> · {lessonLabel(t, String(occurrence.id))}
                        </>
                      ) : (
                        lessonLabel(t, String(occurrence.id))
                      )}
                    </Link>
                  </Button>
                );
              })}
            </div>
          ) : null}
        </>
      )}
      {practiceCharacter || page !== "word" ? null : (
        <SourceDetails
          source={object(selected?.source)}
          verification={object(selected?.verification)}
          id={text(selected?.id)}
        />
      )}
    </>
  );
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
              data-selected={docked && String(entry.id) === activeId ? "" : undefined}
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
                aria-current={docked && String(entry.id) === activeId ? "true" : undefined}
                onPointerDown={() => prefetchExamples(text(entry.hanzi), lessonOf(entry))}
                onClick={(event) => {
                  trigger.current = event.currentTarget;
                  if (docked) setSelected(entry);
                  else openSheet(entry);
                }}
                aria-label={rowLabel}
              >
                <span lang="zh-Hans" className="zh" data-ink={layout === "columns" ? inkStep(hanziText) : undefined}>
                  {hanziText}
                </span>
                {text(entry.pinyin) ? (
                  <span className="pinyin">
                    <PinyinText>{text(entry.pinyin)}</PinyinText>
                  </span>
                ) : (
                  <span className="small muted"><T>Pinyin not supplied</T></span>
                )}
                {layout === "stacked" ? null : <Icon name="arrow" />}
                <span className="vocab-context">
                  {layout === "stacked" && strings(entry.part_of_speech).length ? (
                    <span className="vocab-row-pos small muted shrink-0 whitespace-nowrap">
                      {strings(entry.part_of_speech).map((value) => partOfSpeechName(value, t)).join(", ")}
                    </span>
                  ) : null}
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
                    <span className="small muted shrink-0 whitespace-nowrap">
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
      {dockTarget ? (
        activeEntry ? (
          createPortal(
            <aside className="vocabulary-dock" aria-label={t("Word details")} data-docked="">
              {detail}
            </aside>,
            dockTarget,
          )
        ) : null
      ) : (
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
          ref={sheetRef}
          className={cn(wordSheetClass, "vocabulary-sheet")}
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
              className={cn(wordSheetCloseClass, "sheet-close")}
              aria-label={t("Close vocabulary")}
            >
              <Icon name="close" />
            </Button>
          </SheetClose>
          {detail}
        </SheetContent>
      </Sheet>
      )}
    </>
  );
}
