"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeftIcon,
  BookmarkIcon,
  ChevronRightIcon,
  CloseIcon,
  SearchIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PinyinText } from "@/components/ui/pinyin-text";
import { Seal } from "@/components/ui/seal";
import { SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { StudyAlert } from "@/components/ui/study-alert";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { StudySheet } from "@/components/ui/study-sheet";
import { LabeledField } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SwitchField } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { T } from "@/components/ui/T";
import { PronunciationNotice, SoundButton } from "@/components/pronunciation/Pronunciation";
import { CharacterPracticeLinks, StudyActions, WritingBadge } from "@/components/progress/StudyProgress";
import { SourceDetails } from "@/components/source/SourceDetails";
import { VocabularyExamples } from "@/components/source/VocabularyExamples";
import { useCompactSheet, useSheetOverflow, useTrimmedExamples, wordSheetClass, wordSheetCloseClass, wordSheetWritingClass } from "@/components/source/sheet-layout";
import { cn } from "cn";
import { StrokePractice } from "@/components/writing/StrokePracticeLazy";
import { characters, object, records, strings, text } from "@/lib/corpus/content";
import { lessonSourceHref } from "@/lib/corpus/ids";
import { partOfSpeechName } from "@/lib/corpus/part-of-speech";
import { compactPinyin, compactPinyinQuery } from "@/lib/corpus/pinyin";
import { expressUrl, worldHref } from "@/lib/express/routes";
import type { LearningEntry, WorldWordsResponse } from "@/lib/express/types";
import { bossStatus, indexNodes } from "@/lib/express/world/progress";
import { loadNodes } from "@/lib/express/world/storage.client";
import { useT } from "@/lib/i18n/LanguageProvider";
import { toggleStudyMark, useStudyMarks } from "@/lib/progress/study-marks";
import { getWordWritingStatus, useWritingProgress } from "@/lib/progress/writing";
import { db } from "@/lib/storage/db.client";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { PaperFind } from "../PaperFind";
import { PageHeading } from "../express-shared";
import { useResource } from "../use-resource";

type WordFilter = "all" | "flagged" | "cleared";

function matchesWordQuery(entry: LearningEntry, query: string, compactQuery: string | undefined): boolean {
  if (!query) return true;
  const q = query.toLocaleLowerCase();
  const hanzi = text(entry.record.hanzi) ?? "";
  const pinyin = text(entry.record.pinyin) ?? "";
  const meaning = entry.english.text ?? "";
  if (hanzi.toLocaleLowerCase().includes(q)) return true;
  if (meaning.toLocaleLowerCase().includes(q)) return true;
  if (pinyin.toLocaleLowerCase().includes(q)) return true;
  if (compactQuery && compactPinyin(pinyin).includes(compactQuery)) return true;
  return false;
}

export function ExpressWorldWords() {
  const t = useT();
  const resource = useResource<WorldWordsResponse>(expressUrl({ kind: "worldWords" }));
  const data = resource.value?.data;
  const revision = resource.value?.corpus_revision ?? "";
  useScrollMemory(Boolean(data));

  const study = useStudyMarks();
  const worldNodes = useLiveQuery(
    async () => {
      if (!data?.planetId) return [];
      try {
        return await loadNodes(data.planetId);
      } catch {
        return [];
      }
    },
    [data?.planetId],
  );

  const [filter, setFilter] = useState<WordFilter>("all");
  const [query, setQuery] = useState("");
  const [hideMeanings, setHideMeanings] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, true>>({});
  const [savingFlagId, setSavingFlagId] = useState<string | null>(null);
  const [flagSaveError, setFlagSaveError] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<LearningEntry | null>(null);
  const [sheetPracticeChar, setSheetPracticeChar] = useState<string | null>(null);
  const [enrollNotice, setEnrollNotice] = useState<{ text: string; failed: boolean } | null>(null);
  const sheetTriggerRef = useRef<HTMLButtonElement | null>(null);
  // The word sheet pages (word, examples) instead of scrolling when it is too tall.
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [examplesPage, setExamplesPage] = useState(false);
  const [exampleCount, setExampleCount] = useState(0);
  const sheetOverflow = useSheetOverflow(sheetRef, selectedEntry?.locator.itemId ?? "", Boolean(selectedEntry) && !sheetPracticeChar);
  const compactSheet = useCompactSheet() || sheetOverflow;
  const trimExamples = useTrimmedExamples(sheetRef, compactSheet && examplesPage, selectedEntry?.locator.itemId ?? "");

  const nodeRecords = useMemo(() => indexNodes(worldNodes ?? []), [worldNodes]);

  const clearedByRegionId = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const region of data?.regions ?? []) {
      const status = bossStatus(nodeRecords.get(`${region.id}-boss`));
      map.set(region.id, status === "cleared");
    }
    return map;
  }, [data?.regions, nodeRecords]);

  const clearedRegionCount = useMemo(
    () => Array.from(clearedByRegionId.values()).filter(Boolean).length,
    [clearedByRegionId],
  );

  const flaggedTotalCount = useMemo(() => {
    if (!data) return 0;
    let count = 0;
    for (const region of data.regions) {
      for (const group of region.groups) {
        for (const entry of group.entries) {
          if (study.marks[entry.locator.itemId]?.flagged) count += 1;
        }
      }
    }
    return count;
  }, [data, study.marks]);

  const trimmedQuery = query.trim();
  const compactQuery = useMemo(
    () => (trimmedQuery ? compactPinyinQuery(trimmedQuery) : undefined),
    [trimmedQuery],
  );

  const filteredRegions = useMemo(() => {
    if (!data) return [];
    return data.regions
      .map((region) => {
        const isCleared = Boolean(clearedByRegionId.get(region.id));
        if (filter === "cleared" && !isCleared) return null;
        const groups = region.groups
          .map((group) => {
            const entries = group.entries.filter((entry) => {
              if (filter === "flagged" && !study.marks[entry.locator.itemId]?.flagged) return false;
              return matchesWordQuery(entry, trimmedQuery, compactQuery);
            });
            return entries.length ? { ...group, entries } : null;
          })
          .filter((group): group is NonNullable<typeof group> => group !== null);
        if (!groups.length) return null;
        const visibleCount = groups.reduce((sum, group) => sum + group.entries.length, 0);
        return { ...region, groups, visibleCount, isCleared };
      })
      .filter((region): region is NonNullable<typeof region> => region !== null);
  }, [data, clearedByRegionId, filter, study.marks, trimmedQuery, compactQuery]);

  const shownWordCount = useMemo(
    () => filteredRegions.reduce((sum, region) => sum + region.visibleCount, 0),
    [filteredRegions],
  );

  const selectedHanziChars = useMemo(
    () => (selectedEntry ? characters(text(selectedEntry.record.hanzi) ?? "") : []),
    [selectedEntry],
  );
  const writing = useWritingProgress(selectedHanziChars);

  // Restore focus to the details button cleanly after closing the sheet.
  useEffect(() => {
    if (!selectedEntry && sheetTriggerRef.current) {
      const btn = sheetTriggerRef.current;
      sheetTriggerRef.current = null;
      btn.focus();
    }
  }, [selectedEntry]);

  async function handleToggleFlag(id: string) {
    setSavingFlagId(id);
    setFlagSaveError(null);
    try {
      await toggleStudyMark(id, "flagged");
    } catch {
      setFlagSaveError(t("Could not save flag. Check browser storage and retry."));
    } finally {
      setSavingFlagId(null);
    }
  }

  function handleOpenDetails(entry: LearningEntry, trigger: HTMLButtonElement) {
    sheetTriggerRef.current = trigger;
    setSheetPracticeChar(null);
    setEnrollNotice(null);
    setExamplesPage(false);
    setExampleCount(0);
    setSelectedEntry(entry);
  }

  async function enrollSelected() {
    if (!selectedEntry) return;
    const id = text(selectedEntry.record.id) ?? selectedEntry.locator.itemId;
    const hanzi = text(selectedEntry.record.hanzi);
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
          pinyin: text(selectedEntry.record.pinyin),
          meaning: text(object(selectedEntry.record.definitions).en) ?? selectedEntry.english.text ?? undefined,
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

  if (resource.error) {
    return (
      <>
        <PageHeading title={t("Word list")} back={{ href: "/express", label: t("Back") }} compact />
        <StudyAlert variant="error">
          <p><T>{resource.error}</T></p>
          <Button variant="secondary" onClick={resource.retry}>
            <T>Retry</T>
          </Button>
        </StudyAlert>
      </>
    );
  }

  if (!data) {
    return (
      <div className="grid gap-4" role="status" aria-label={t("Loading word list")}>
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  const selectedId = selectedEntry?.locator.itemId ?? "";
  const selectedHanzi = selectedEntry ? (text(selectedEntry.record.hanzi) ?? t("Vocabulary")) : "";
  const selectedPinyin = selectedEntry ? text(selectedEntry.record.pinyin) : undefined;
  const selectedMeaning = selectedEntry
    ? (text(object(selectedEntry.record.definitions).en) ?? selectedEntry.english.text)
    : undefined;
  const selectedMeasureWords = selectedEntry ? strings(selectedEntry.record.measure_words) : [];
  const selectedPartsOfSpeech = selectedEntry
    ? strings(selectedEntry.record.part_of_speech).map((value) => partOfSpeechName(value, t))
    : [];
  const selectedOccurrences = selectedEntry ? records(selectedEntry.record.source_occurrences) : [];
  const selectedLessonHref = selectedEntry
    ? (selectedEntry.sourceHref ??
      (selectedOccurrences[0]
        ? lessonSourceHref(Number(selectedOccurrences[0].lesson_number), String(selectedOccurrences[0].id))
        : null))
    : null;

  const filtering = filter !== "all" || Boolean(trimmedQuery);

  return (
    <>
      <PageHeading
        title={t("Word list")}
        back={{ href: worldHref({ kind: "planet", planetId: data.planetId }), label: data.planetTitle }}
        compact
      />

      <PaperFind
        label={t("Filter words")}
        placeholder={t("Search Hanzi, pinyin, or English…")}
        value={query}
        onChange={setQuery}
        active={filter !== "all" || hideMeanings}
        filters={(close) => (
          <>
            <div className="grid gap-2">
              <p className="m-0 text-(length:--type-label) font-semibold" id="word-filter-label">
                <T>Show</T>
              </p>
              <Tabs value={filter} onValueChange={(value) => setFilter(value as WordFilter)}>
                <TabsList aria-labelledby="word-filter-label" className="paper-find-options">
                  <TabsTrigger value="all">
                    <T params={{ count: data.totalWords }}>{"All ({count})"}</T>
                  </TabsTrigger>
                  <TabsTrigger value="flagged">
                    <T params={{ count: flaggedTotalCount }}>{"Flagged ({count})"}</T>
                  </TabsTrigger>
                  <TabsTrigger value="cleared">
                    <T params={{ count: clearedRegionCount }}>{"Cleared regions ({count})"}</T>
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            <SwitchField
              checked={hideMeanings}
              onCheckedChange={(checked) => {
                setHideMeanings(checked);
                setRevealedIds({});
              }}
            >
              <T>Hide meanings</T>
            </SwitchField>
            <LabeledField label={t("Go to")} htmlFor="word-go-to">
              <Select
                onValueChange={(value) => {
                  close();
                  // Scroll after the popover and the select have released their focus and scroll lock.
                  window.setTimeout(() => document.getElementById(`world-region-${value}`)?.scrollIntoView({ block: "start" }), 450);
                }}
              >
                <SelectTrigger id="word-go-to">
                  <SelectValue placeholder={t("A region")} />
                </SelectTrigger>
                <SelectContent position="popper">
                  {filteredRegions.map((region) => (
                    <SelectItem key={region.id} value={String(region.order)}>
                      {region.title ?? t("Region {order}", { order: region.order })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </LabeledField>
          </>
        )}
      />

      {study.error ? <StudyAlert variant="error">{t(study.error)}</StudyAlert> : null}
      {flagSaveError ? <StudyAlert variant="error">{flagSaveError}</StudyAlert> : null}

      <p className="m-0 mt-1 mb-2 text-(length:--type-label) text-muted-foreground tabular-nums" role="status">
        {filtering ? (
          <T params={{ shown: shownWordCount, total: data.totalWords }}>{"Showing {shown} of {total} words"}</T>
        ) : (
          <T params={{ count: data.totalWords }}>{"{count} words"}</T>
        )}
      </p>

      {filteredRegions.length === 0 ? (
        <StudyEmpty>
          <SearchIcon size={24} aria-hidden="true" />
          <h2 className="m-0 text-(length:--type-section)">
            <T>No matching words</T>
          </h2>
          <p className="m-0 text-muted-foreground">
            {filter === "flagged" ? (
              <T>You have not flagged any words matching this filter yet.</T>
            ) : filter === "cleared" ? (
              <T>Clear a region boss trial to unlock its cleared-region filter, or switch back to all words.</T>
            ) : (
              <T>Try a different Hanzi, pinyin, or English search term.</T>
            )}
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setFilter("all");
              setQuery("");
            }}
          >
            <T>Show all words</T>
          </Button>
        </StudyEmpty>
      ) : (
        <div className="grid gap-8">
          {filteredRegions.map((region) => {
            const zhTitle = text(region.lessonTitle.zh);
            const pyTitle = text(region.lessonTitle.pinyin);
            const enTitle = text(region.lessonTitle.en);
            const regionTitle = region.title ?? t("Region {order}", { order: region.order });
            return (
              <section key={region.id} id={`world-region-${region.order}`} aria-labelledby={`world-region-heading-${region.order}`} className="grid scroll-mt-20 gap-3">
                <header className="grid gap-1">
                  <h2 id={`world-region-heading-${region.order}`} className="m-0 flex items-center gap-2 text-(length:--type-title)">
                    {regionTitle}
                    {region.isCleared ? (
                      <>
                        <Seal data-size="sm" aria-hidden="true" />
                        <span className="sr-only"><T>Cleared</T></span>
                      </>
                    ) : null}
                  </h2>
                  {zhTitle || pyTitle || enTitle ? (
                    <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-(length:--type-label)">
                      {zhTitle ? <span className="zh font-semibold" lang="zh-Hans">{zhTitle}</span> : null}
                      {pyTitle ? <span className="pinyin"><PinyinText>{pyTitle}</PinyinText></span> : null}
                      {enTitle ? <span className="text-muted-foreground">{enTitle}</span> : null}
                    </p>
                  ) : null}
                  <p className="m-0 flex flex-wrap gap-x-4 text-(length:--type-label)">
                    <Button asChild variant="link" className="h-auto min-h-11 p-0">
                      <Link href={worldHref({ kind: "region", planetId: region.planetId, order: region.order })}>
                        <T>Open region</T>
                        <ChevronRightIcon size={16} aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button asChild variant="link" className="h-auto min-h-11 p-0">
                      <Link href={`/express/words/${region.bookId}/${region.lessonNumber}`}>
                        <T params={{ number: region.lessonNumber }}>{"Chapter {number}"}</T>
                        {zhTitle ? ` · ${zhTitle}` : ""}
                      </Link>
                    </Button>
                  </p>
                </header>

                {region.groups.map((group) => (
                  <div key={group.id} className="grid gap-1">
                    <h3 className="m-0 flex items-baseline justify-between gap-2 text-(length:--type-section)">
                      {group.title}
                      <span className="shrink-0 text-(length:--type-micro) font-normal whitespace-nowrap text-muted-foreground tabular-nums">
                        {group.entries.length === 1 ? (
                          <T params={{ count: group.entries.length }}>{"{count} word"}</T>
                        ) : (
                          <T params={{ count: group.entries.length }}>{"{count} words"}</T>
                        )}
                      </span>
                    </h3>
                    <ul className="m-0 list-none divide-y divide-vocabulary-border p-0">
                      {group.entries.map((entry) => {
                        const id = entry.locator.itemId;
                        const hanzi = text(entry.record.hanzi) ?? t("Word");
                        const pinyin = text(entry.record.pinyin);
                        const meaning = text(object(entry.record.definitions).en) ?? entry.english.text;
                        const flagged = Boolean(study.marks[id]?.flagged);
                        const isRevealed = !hideMeanings || Boolean(revealedIds[id]);
                        return (
                          <li key={id} data-flagged={flagged} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-1 py-1.5">
                            <div className="grid min-w-0">
                              <Button
                                type="button"
                                variant="ghost"
                                aria-label={t("Details for {word}", { word: hanzi })}
                                className="h-auto min-h-11 w-fit flex-wrap items-baseline justify-start gap-x-3 px-0! py-0! text-left font-normal"
                                onClick={(event) => handleOpenDetails(entry, event.currentTarget)}
                              >
                                <span className="zh text-(length:--type-chinese) leading-tight" lang="zh-Hans">{hanzi}</span>
                                {pinyin ? <span className="pinyin text-(length:--type-label)"><PinyinText>{pinyin}</PinyinText></span> : null}
                              </Button>
                              {isRevealed ? (
                                <p className="m-0 -mt-1.5 pb-2 text-(length:--type-label)">
                                  {meaning ?? <span className="text-muted-foreground"><T>Meaning not supplied</T></span>}
                                </p>
                              ) : (
                                <Button
                                  type="button"
                                  variant="link"
                                  className="h-auto min-h-11 w-fit p-0!"
                                  onClick={() => setRevealedIds((prev) => ({ ...prev, [id]: true }))}
                                >
                                  <T>Reveal meaning</T>
                                </Button>
                              )}
                            </div>
                            <div className="flex items-center">
                              <SoundButton id={`world-word:${id}`} hanzi={hanzi} />
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                data-flagged={flagged}
                                aria-pressed={flagged}
                                aria-label={flagged ? t("Unflag {word}", { word: hanzi }) : t("Flag {word}", { word: hanzi })}
                                disabled={savingFlagId === id || study.isLoading || Boolean(study.error)}
                                onClick={() => void handleToggleFlag(id)}
                              >
                                <BookmarkIcon size={20} fill={flagged ? "currentColor" : "none"} aria-hidden="true" />
                              </Button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      )}

      <PronunciationNotice />

      <StudySheet
        open={Boolean(selectedEntry)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedEntry(null);
            setSheetPracticeChar(null);
          }
        }}
        onEscapeKeyDown={(event) => {
          if (selectedEntry) {
            event.preventDefault();
            setSelectedEntry(null);
            setSheetPracticeChar(null);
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
          {selectedEntry ? (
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
                {text(selectedEntry.record.hanzi) ? (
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
                  {text(selectedEntry.record.hanzi) ? (
                    <VocabularyExamples
                      hanzi={selectedHanzi}
                      lessonNumber={selectedEntry.locator.lessonNumber}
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
                      mark={study.marks[selectedId]}
                      unavailable={study.isLoading || Boolean(study.error)}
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
                    source={selectedEntry.source}
                    verification={selectedEntry.verification}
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
    </>
  );
}
