"use client";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, type ComponentProps } from "react";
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
import { lessonSourceHref } from "@/lib/corpus/ids";
import { partOfSpeechName } from "@/lib/corpus/part-of-speech";
import { VocabularyExamples } from "@/components/source/VocabularyExamples";

function DockTitle({ className, ...props }: ComponentProps<"h2">) {
  return <h2 className={className} {...props} />;
}
function DockDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("m-0", className)} {...props} />;
}

const sheetCloseClass =
  "absolute right-4 top-4 min-w-11 min-h-11 border-0 bg-transparent text-primary inline-flex items-center justify-center p-0";

const sheetWritingClass = "mt-1 grid [grid-template-columns:repeat(6,_minmax(0,_1fr))] gap-1.5";

const vocabularyEntryClass =
  "flex items-center gap-2 border-b border-b-vocabulary-border min-w-0 last:border-b-0 [transition:background-color_var(--motion-feedback)_var(--motion-ease-out)] hover:bg-vocabulary-hover [transition-property:background-color,_border-color,_color,_opacity,_transform]";

const vocabularySheetClass =
  "fixed bottom-0 left-0 right-0 bg-card z-[51] pt-7.5 pb-[max(32px,_env(safe-area-inset-bottom))] px-6 rounded-none max-h-[85dvh] overflow-auto [animation:sheet-in_var(--motion-sheet-enter)_var(--motion-ease-out)_both] block border-0 [box-shadow:none] data-[state=closed]:[animation-name:sheet-out] data-[state=closed]:[animation-duration:var(--motion-sheet-exit)] data-[state=closed]:[animation-timing-function:var(--motion-ease-in)] data-[state=closed]:pointer-events-none md:bottom-7.5 md:mx-auto md:w-[min(500px,_calc(100vw_-_48px))] md:rounded-(--radius)";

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
  const selectedLessonNumber =
    selected?.lesson_number !== undefined ? Number(selected.lesson_number)
    : selectedOccurrences[0] ? Number(selectedOccurrences[0].lesson_number) : undefined;
  const selectedLessonHref = selected
    ? (sourceLinks[String(selected.id)] ??
      (selectedOccurrences[0] ? lessonSourceHref(Number(selectedOccurrences[0].lesson_number), String(selectedOccurrences[0].id)) : null))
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
      <p className="meaning m-0">
        {text(object(selected?.definitions).en) ?? t("Meaning not supplied in the source.")}
      </p>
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
          {text(selected?.hanzi) ? (
            <VocabularyExamples
              hanzi={String(selected?.hanzi)}
              lessonNumber={selectedLessonNumber}
              pronunciation={Boolean(pronunciation)}
            />
          ) : null}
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
              <Button asChild variant="link" size="sm">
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
          {records(selected?.source_occurrences).length > 1 ? (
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
                onClick={(event) => {
                  trigger.current = event.currentTarget;
                  if (docked) setSelected(entry);
                  else openSheet(entry);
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
                {layout === "stacked" ? null : <Icon name="arrow" />}
                <span className="vocab-context">
                  {layout === "stacked" && strings(entry.part_of_speech).length ? (
                    <span className="vocab-row-pos small muted">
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
          {detail}
        </SheetContent>
      </Sheet>
      )}
    </>
  );
}
