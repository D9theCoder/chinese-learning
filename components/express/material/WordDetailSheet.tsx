"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeftIcon, ChevronRightIcon, CloseIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PinyinText } from "@/components/ui/pinyin-text";
import { SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { StudyAlert } from "@/components/ui/study-alert";
import { StudySheet } from "@/components/ui/study-sheet";
import { T } from "@/components/ui/T";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { CharacterPracticeLinks, StudyActions, WritingBadge } from "@/components/progress/StudyProgress";
import { SourceDetails } from "@/components/source/SourceDetails";
import { VocabularyExamples } from "@/components/source/VocabularyExamples";
import {
  useCompactSheet,
  useSheetOverflow,
  useTrimmedExamples,
  wordSheetClass,
  wordSheetCloseClass,
  wordSheetWritingClass,
} from "@/components/source/sheet-layout";
import { StrokePractice } from "@/components/writing/StrokePracticeLazy";
import { characters, object, records, strings, text } from "@/lib/corpus/content";
import { lessonSourceHref } from "@/lib/corpus/ids";
import { partOfSpeechName } from "@/lib/corpus/part-of-speech";
import type { LearningEntry } from "@/lib/express/types";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { StudyMarkState } from "@/lib/progress/study-marks";
import { db } from "@/lib/storage/db.client";
import { getWordWritingStatus, useWritingProgress } from "@/lib/progress/writing";
import { cn } from "cn";

/** Bottom detail sheet for a word selected on `/express/words`, including examples, stroke practice, and review enrollment. */
export function WordDetailSheet({
  entry,
  revision,
  mark,
  studyUnavailable,
  onClose,
}: {
  entry: LearningEntry | null;
  revision: string;
  mark: StudyMarkState | undefined;
  studyUnavailable: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const [sheetPracticeChar, setSheetPracticeChar] = useState<string | null>(null);
  const [enrollNotice, setEnrollNotice] = useState<{ text: string; failed: boolean } | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [examplesPage, setExamplesPage] = useState(false);
  const [exampleCount, setExampleCount] = useState(0);

  // The sheet stays mounted while it slides away, so it keeps drawing the word
  // it had. State resets when a word opens, never as one closes.
  const [shown, setShown] = useState(entry);
  const openId = entry?.locator.itemId ?? null;
  const [prevOpenId, setPrevOpenId] = useState(openId);
  if (openId !== prevOpenId) {
    setPrevOpenId(openId);
    if (openId !== null) {
      setSheetPracticeChar(null);
      setEnrollNotice(null);
      setExamplesPage(false);
      setExampleCount(0);
    }
  }
  if (entry && entry !== shown) setShown(entry);
  const selectedId = shown?.locator.itemId ?? "";

  const sheetOverflow = useSheetOverflow(sheetRef, selectedId, Boolean(entry) && !sheetPracticeChar);
  const compactSheet = useCompactSheet() || sheetOverflow;
  const trimExamples = useTrimmedExamples(sheetRef, compactSheet && examplesPage, selectedId);

  const selectedHanziChars = useMemo(
    () => (shown ? characters(text(shown.record.hanzi) ?? "") : []),
    [shown],
  );
  const writing = useWritingProgress(selectedHanziChars);

  const selectedHanzi = shown ? (text(shown.record.hanzi) ?? t("Vocabulary")) : "";
  const selectedPinyin = shown ? text(shown.record.pinyin) : undefined;
  const selectedMeaning = shown
    ? (text(object(shown.record.definitions).en) ?? shown.english.text)
    : undefined;
  const selectedMeasureWords = shown ? strings(shown.record.measure_words) : [];
  const selectedPartsOfSpeech = shown
    ? strings(shown.record.part_of_speech).map((value) => partOfSpeechName(value, t))
    : [];
  const selectedOccurrences = shown ? records(shown.record.source_occurrences) : [];
  const selectedLessonHref = shown
    ? (shown.sourceHref ??
      (selectedOccurrences[0]
        ? lessonSourceHref(Number(selectedOccurrences[0].lesson_number), String(selectedOccurrences[0].id))
        : null))
    : null;

  async function enrollSelected() {
    if (!shown) return;
    const id = text(shown.record.id) ?? shown.locator.itemId;
    const hanzi = text(shown.record.hanzi);
    if (!id || !hanzi) return;
    if (!/^[a-f0-9]{64}$/.test(revision)) {
      setEnrollNotice({
        text: t("The source revision is unavailable. Reopen the entry from a lesson or retry while online."),
        failed: true,
      });
      return;
    }
    try {
      const { enrollVocabulary } = await import("@/lib/review/fsrs");
      const existing = await db.reviewCards.get(`vocab:${id}:recognition`);
      if (existing && existing.corpusRevision !== revision) {
        setEnrollNotice({
          text: t("This card was saved from a different corpus revision. Its saved meaning is retained; review it before replacing."),
          failed: true,
        });
        return;
      }
      const added = await enrollVocabulary(
        {
          id,
          hanzi,
          pinyin: text(shown.record.pinyin),
          meaning: text(object(shown.record.definitions).en) ?? shown.english.text ?? undefined,
        },
        revision,
      );
      setEnrollNotice({
        text: added ? t("Added to your vocabulary review.") : t("This entry is already in your review."),
        failed: false,
      });
    } catch {
      setEnrollNotice({
        text: t("This device could not save the review card. Check browser storage and retry."),
        failed: true,
      });
    }
  }

  return (
    <StudySheet
      open={Boolean(entry)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      onEscapeKeyDown={(event) => {
        if (entry) {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <SheetContent side="bottom" ref={sheetRef} className={cn(wordSheetClass, "vocabulary-sheet")} showCloseButton={false}>
        <SheetClose asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("Close details")}
            className={cn(wordSheetCloseClass, "sheet-close")}
          >
            <CloseIcon size={18} aria-hidden="true" />
          </Button>
        </SheetClose>
        {shown ? (
          <>
            <div className="flex items-baseline flex-wrap gap-y-0.5 gap-x-3 pr-11 mb-4">
              <SheetTitle className="text-(length:--type-lesson-title) font-[450]" lang="zh-Hans">
                {selectedHanzi}
              </SheetTitle>
              <SheetDescription className="pinyin m-0">
                {selectedPinyin ? (
                  <PinyinText>{selectedPinyin}</PinyinText>
                ) : (
                  t("Printed pinyin not supplied")
                )}
              </SheetDescription>
              {selectedPartsOfSpeech.length || selectedMeasureWords.length ? (
                <span className="small muted">
                  {selectedPartsOfSpeech.join(", ")}
                  {selectedPartsOfSpeech.length && selectedMeasureWords.length ? " · " : null}
                  {selectedMeasureWords.length ? (
                    <>
                      <T>Measure words:</T> <span lang="zh-Hans">{selectedMeasureWords.join(" / ")}</span>
                    </>
                  ) : null}
                </span>
              ) : null}
              {text(shown.record.hanzi) ? (
                <SoundButton id={`world-word-sheet:${selectedId}`} hanzi={selectedHanzi} />
              ) : null}
            </div>

            {compactSheet && examplesPage ? null : (
              <p className="meaning m-0">
                {selectedMeaning ?? t("Meaning not supplied in the source.")}
              </p>
            )}

            {sheetPracticeChar ? (
              <div className={wordSheetWritingClass}>
                <Button variant="ghost" onClick={() => setSheetPracticeChar(null)}>
                  <ArrowLeftIcon size={16} aria-hidden="true" />
                  <T>Back to word</T>
                </Button>
                <StrokePractice
                  key={sheetPracticeChar}
                  character={sheetPracticeChar}
                  sourceItemId={selectedId}
                  allowEnrollment={false}
                />
              </div>
            ) : (
              <>
                {compactSheet && examplesPage ? (
                  <Button variant="ghost" className="-mt-2 w-fit" autoFocus onClick={() => setExamplesPage(false)}>
                    <ArrowLeftIcon size={16} aria-hidden="true" />
                    <T>Back to word</T>
                  </Button>
                ) : null}
                {text(shown.record.hanzi) ? (
                  <VocabularyExamples
                    hanzi={selectedHanzi}
                    lessonNumber={shown.locator.lessonNumber}
                    pronunciation
                    hidden={compactSheet && !examplesPage}
                    tight={compactSheet}
                    limit={trimExamples ? 1 : undefined}
                    onCount={setExampleCount}
                  />
                ) : null}
                {compactSheet && examplesPage ? null : (
                  <>
                    <div className={cn("grid gap-2", compactSheet ? "mt-3" : "mt-6")}>
                      <h3 className="m-0 text-(length:--type-section)"><T>Practice one character</T></h3>
                      <div className="flex items-center flex-wrap gap-y-2 gap-x-3">
                        <WritingBadge status={getWordWritingStatus(selectedHanzi, writing.progress)} />
                        <CharacterPracticeLinks
                          word={selectedHanzi}
                          sourceId={selectedId}
                          returnTo="/express/words"
                          onPractice={(character) => setSheetPracticeChar(character)}
                        />
                      </div>
                    </div>

                    <div className={cn("flex flex-wrap items-center gap-2", compactSheet ? "mt-3" : "mt-4")}>
                      <Button variant="secondary" onClick={() => void enrollSelected()}>
                        <T>Add to vocabulary review</T>
                      </Button>
                      {selectedLessonHref ? (
                        <Button asChild variant="secondary">
                          <Link href={selectedLessonHref} prefetch={false}>
                            <T>See in lesson</T>
                            <ChevronRightIcon size={16} aria-hidden="true" />
                          </Link>
                        </Button>
                      ) : null}
                    </div>

                    <div className={compactSheet ? "mt-2" : "mt-4"}>
                      <StudyActions
                        id={selectedId}
                        label={selectedHanzi}
                        mark={mark}
                        unavailable={studyUnavailable}
                      />
                    </div>

                    {enrollNotice ? (
                      <StudyAlert
                        variant={enrollNotice.failed ? "error" : "success"}
                        role={enrollNotice.failed ? undefined : "status"}
                        className="mt-3"
                      >
                        {enrollNotice.text}
                      </StudyAlert>
                    ) : null}
                    {compactSheet && exampleCount > 0 ? (
                      <div className="mt-1">
                        <Button variant="ghost" onClick={() => setExamplesPage(true)}>
                          <T>Examples</T>
                        </Button>
                      </div>
                    ) : null}
                    <SourceDetails
                      source={shown.source}
                      verification={shown.verification}
                      id={selectedId}
                    />
                  </>
                )}
              </>
            )}
          </>
        ) : null}
      </SheetContent>
    </StudySheet>
  );
}
