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
import { Input } from "@/components/ui/input";
import { PinyinText } from "@/components/ui/pinyin-text";
import { Seal } from "@/components/ui/seal";
import { SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { StudyAlert } from "@/components/ui/study-alert";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { StudySheet } from "@/components/ui/study-sheet";
import { T } from "@/components/ui/T";
import { PronunciationNotice, SoundButton } from "@/components/pronunciation/Pronunciation";
import { CharacterPracticeLinks, StudyActions, WritingBadge } from "@/components/progress/StudyProgress";
import { SourceDetails } from "@/components/source/SourceDetails";
import { VocabularyExamples } from "@/components/source/VocabularyExamples";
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
import { useResource } from "../use-resource";
import { Icon } from "@/components/layout/Icon";
import { ArtFrame } from "./art";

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
      <div className="express-world grid gap-4" data-planet="hsk-1">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="secondary" size="sm">
            <Link href="/express/hsk-1">
              <ArrowLeftIcon size={16} aria-hidden="true" />
              <T>Star chart</T>
            </Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href="/express">
              <T>Express Learn</T>
            </Link>
          </Button>
        </div>
        <h1 className="m-0 text-(length:--type-headline)">
          <T>Word list</T>
        </h1>
        <StudyAlert variant="error">
          <p><T>{resource.error}</T></p>
          <Button variant="secondary" onClick={resource.retry}>
            <T>Retry</T>
          </Button>
        </StudyAlert>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="express-world grid gap-4" data-planet="hsk-1" role="status" aria-label={t("Loading word list")}>
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-24 w-full" />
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

  return (
    <div className="express-world grid gap-5" data-planet={data.planetId}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href={worldHref({ kind: "planet", planetId: data.planetId })}>
                <ArrowLeftIcon size={16} aria-hidden="true" />
                {data.planetTitle}
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/express">
                <T>Express Learn</T>
              </Link>
            </Button>
            <span className="world-tag" data-tone="accent">
              <T params={{ count: data.totalWords }}>{"{count} source words"}</T>
            </span>
          </div>
          <h1 className="m-0 text-(length:--type-headline) tracking-tight">
            <T>Word list</T>
          </h1>
          <p className="m-0 world-muted">
            <T>Every source word in lesson order. Hear audio, flag tricky words, or hide meanings for a quick self-check.</T>
          </p>
        </div>
        <ArtFrame size="sm" label={t("Word list icon")}>
          <Icon name="wordlist" size={40} />
        </ArtFrame>
      </header>

      <PronunciationNotice />

      {study.error ? <StudyAlert variant="error">{t(study.error)}</StudyAlert> : null}
      {flagSaveError ? <StudyAlert variant="error">{flagSaveError}</StudyAlert> : null}

      <section className="world-panel grid gap-3" aria-label={t("Word list controls")}>
        <div className="grid gap-1.5">
          <label htmlFor="world-words-search" className="text-(length:--type-label) font-semibold">
            <T>Filter words</T>
          </label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Input
                id="world-words-search"
                type="search"
                className="world-search-input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("Search Hanzi, pinyin, or English…")}
              />
            </div>
            {query ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setQuery("")}
              >
                <CloseIcon size={16} aria-hidden="true" />
                <T>Clear</T>
              </Button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="world-filter-row" role="group" aria-label={t("Word filters")}>
            <Button
              type="button"
              size="sm"
              className="world-filter-btn"
              data-active={filter === "all"}
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
            >
              <T params={{ count: data.totalWords }}>{"All ({count})"}</T>
            </Button>
            <Button
              type="button"
              size="sm"
              className="world-filter-btn"
              data-active={filter === "flagged"}
              aria-pressed={filter === "flagged"}
              onClick={() => setFilter("flagged")}
            >
              <T params={{ count: flaggedTotalCount }}>{"Flagged ({count})"}</T>
            </Button>
            <Button
              type="button"
              size="sm"
              className="world-filter-btn"
              data-active={filter === "cleared"}
              aria-pressed={filter === "cleared"}
              onClick={() => setFilter("cleared")}
            >
              <T params={{ count: clearedRegionCount }}>{"Cleared regions ({count})"}</T>
            </Button>
          </div>

          <Button
            type="button"
            size="sm"
            className="world-filter-btn"
            data-active={hideMeanings}
            aria-pressed={hideMeanings}
            onClick={() => {
              setHideMeanings((prev) => !prev);
              setRevealedIds({});
            }}
          >
            {hideMeanings ? <T>Meanings hidden · self-check</T> : <T>Hide meanings</T>}
          </Button>
        </div>

        <p className="m-0 text-(length:--type-label) world-muted tabular-nums" role="status">
          <T params={{ shown: shownWordCount, total: data.totalWords, regions: filteredRegions.length }}>
            {"Showing {shown} of {total} words across {regions} regions"}
          </T>
        </p>
      </section>

      {filteredRegions.length > 0 ? (
        <nav className="world-sticky-index" aria-label={t("Jump to region")}>
          <span className="text-(length:--type-micro) font-semibold world-muted mr-1">
            <T>Regions:</T>
          </span>
          {filteredRegions.map((region) => (
            <a
              key={region.id}
              href={`#world-region-${region.order}`}
              className="world-pressable world-index-jump"
              data-cleared={region.isCleared}
              aria-label={t("Jump to Region {order}", { order: region.order })}
            >
              <span>{`R${region.order}`}</span>
              {region.isCleared ? <Seal data-size="sm" /> : null}
            </a>
          ))}
        </nav>
      ) : null}

      {filteredRegions.length === 0 ? (
        <StudyEmpty className="world-panel">
          <SearchIcon size={24} aria-hidden="true" />
          <h2 className="m-0 text-(length:--type-section)">
            <T>No matching words</T>
          </h2>
          <p className="m-0 world-muted">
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
        <div className="grid gap-6">
          {filteredRegions.map((region) => {
            const zhTitle = text(region.lessonTitle.zh);
            const pyTitle = text(region.lessonTitle.pinyin);
            const enTitle = text(region.lessonTitle.en);
            const regionTitle = region.title ?? t("Region {order}", { order: region.order });
            return (
              <section
                key={region.id}
                id={`world-region-${region.order}`}
                className="world-word-region"
                aria-labelledby={`world-region-heading-${region.order}`}
              >
                <div className="world-panel flex flex-wrap items-start justify-between gap-3">
                  <div className="grid gap-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="world-tag" data-tone="accent">
                        <T params={{ order: region.order }}>{"Region {order}"}</T>
                      </span>
                      <span className="world-tag">
                        {region.visibleCount === 1 ? (
                          <T params={{ count: region.visibleCount }}>{"{count} word"}</T>
                        ) : (
                          <T params={{ count: region.visibleCount }}>{"{count} words"}</T>
                        )}
                      </span>
                      {region.isCleared ? (
                        <span className="world-tag" data-tone="cleared">
                          <Seal data-size="sm" />
                          <span><T>Cleared</T></span>
                        </span>
                      ) : null}
                    </div>
                    <h2
                      id={`world-region-heading-${region.order}`}
                      className="m-0 text-(length:--type-title)"
                    >
                      {regionTitle}
                    </h2>
                    {zhTitle || pyTitle || enTitle ? (
                      <p className="m-0 flex flex-wrap items-baseline gap-2 text-(length:--type-label)">
                        {zhTitle ? (
                          <span className="zh font-semibold" lang="zh-Hans">{zhTitle}</span>
                        ) : null}
                        {pyTitle ? (
                          <span className="pinyin"><PinyinText>{pyTitle}</PinyinText></span>
                        ) : null}
                        {enTitle ? (
                          <span className="world-muted">{enTitle}</span>
                        ) : null}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild variant="secondary" size="sm">
                      <Link href={worldHref({ kind: "region", planetId: region.planetId, order: region.order })}>
                        <T>Open region</T>
                        <ChevronRightIcon size={16} aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button asChild variant="secondary" size="sm">
                      <Link href={`/express/words/${region.bookId}/${region.lessonNumber}`}>
                        <T params={{ number: region.lessonNumber }}>{"Chapter {number}"}</T>
                        {zhTitle ? ` · ${zhTitle}` : ""}
                      </Link>
                    </Button>
                  </div>
                </div>

                {region.groups.map((group) => (
                  <div key={group.id} className="grid gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="m-0 text-(length:--type-section)">
                        {group.title}
                      </h3>
                      <span className="text-(length:--type-micro) world-muted tabular-nums">
                        {group.entries.length === 1 ? (
                          <T params={{ count: group.entries.length }}>{"{count} word"}</T>
                        ) : (
                          <T params={{ count: group.entries.length }}>{"{count} words"}</T>
                        )}
                      </span>
                    </div>

                    <div className="world-word-grid">
                      {group.entries.map((entry) => {
                        const id = entry.locator.itemId;
                        const hanzi = text(entry.record.hanzi) ?? t("Word");
                        const pinyin = text(entry.record.pinyin);
                        const meaning = text(object(entry.record.definitions).en) ?? entry.english.text;
                        const flagged = Boolean(study.marks[id]?.flagged);
                        const isRevealed = !hideMeanings || Boolean(revealedIds[id]);
                        return (
                          <article
                            key={id}
                            className="world-word-tile"
                            data-flagged={flagged}
                          >
                            <div className="grid gap-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="m-0 zh text-(length:--type-chinese) leading-tight" lang="zh-Hans">
                                    {hanzi}
                                  </p>
                                  {pinyin ? (
                                    <p className="m-0 mt-1 pinyin text-(length:--type-label)">
                                      <PinyinText>{pinyin}</PinyinText>
                                    </p>
                                  ) : null}
                                </div>
                                <SoundButton id={`world-word:${id}`} hanzi={hanzi} />
                              </div>

                              <div className="min-h-7 flex items-center">
                                {isRevealed ? (
                                  <p className="m-0 text-(length:--type-label)">
                                    {meaning ? (
                                      <span>{meaning}</span>
                                    ) : (
                                      <span className="world-muted"><T>Meaning not supplied</T></span>
                                    )}
                                  </p>
                                ) : (
                                  <Button
                                    type="button"
                                    size="sm"
                                    className="world-ghost-btn"
                                    onClick={() =>
                                      setRevealedIds((prev) => ({ ...prev, [id]: true }))
                                    }
                                  >
                                    <T>Reveal meaning</T>
                                  </Button>
                                )}
                              </div>
                            </div>

                            <div className="world-word-tile-footer">
                              <Button
                                type="button"
                                size="sm"
                                className="world-ghost-btn"
                                data-flagged={flagged}
                                aria-pressed={flagged}
                                aria-label={
                                  flagged
                                    ? t("Unflag {word}", { word: hanzi })
                                    : t("Flag {word}", { word: hanzi })
                                }
                                disabled={savingFlagId === id || study.isLoading || Boolean(study.error)}
                                onClick={() => void handleToggleFlag(id)}
                              >
                                <BookmarkIcon
                                  size={16}
                                  fill={flagged ? "currentColor" : "none"}
                                  aria-hidden="true"
                                />
                                <span>{flagged ? t("Flagged") : t("Flag")}</span>
                              </Button>

                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                aria-label={t("Details for {word}", { word: hanzi })}
                                onClick={(event) => handleOpenDetails(entry, event.currentTarget)}
                              >
                                <T>Details</T>
                              </Button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      )}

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
        <SheetContent side="bottom" showCloseButton={false}>
          <SheetClose asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("Close details")}
              className="absolute right-4 top-4"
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

              <p className="meaning m-0">
                {selectedMeaning ?? t("Meaning not supplied in the source.")}
              </p>

              {sheetPracticeChar ? (
                <div className="mt-4 grid gap-3">
                  <Button variant="ghost" onClick={() => setSheetPracticeChar(null)} className="w-fit">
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
                  {text(selectedEntry.record.hanzi) ? (
                    <VocabularyExamples
                      hanzi={selectedHanzi}
                      lessonNumber={selectedEntry.locator.lessonNumber}
                      pronunciation
                    />
                  ) : null}

                  <div className="mt-6 grid gap-2">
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

                  <div className="mt-4 flex flex-wrap items-center gap-2">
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

                  <div className="mt-4">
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

                  <SourceDetails
                    source={selectedEntry.source}
                    verification={selectedEntry.verification}
                    id={selectedId}
                  />
                </>
              )}
            </>
          ) : null}
        </SheetContent>
      </StudySheet>
    </div>
  );
}
