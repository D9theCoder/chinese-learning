"use client";

import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { SearchIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StudyAlert } from "@/components/ui/study-alert";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { LabeledField } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SwitchField } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { T } from "@/components/ui/T";
import { PronunciationNotice } from "@/components/pronunciation/Pronunciation";
import { text } from "@/lib/corpus/content";
import { compactPinyin, compactPinyinQuery } from "@/lib/corpus/pinyin";
import { expressUrl, worldHref } from "@/lib/express/routes";
import type { LearningEntry, WorldWordsResponse } from "@/lib/express/types";
import { bossStatus, indexNodes } from "@/lib/express/world/progress";
import { loadNodes } from "@/lib/express/world/storage.client";
import { useT } from "@/lib/i18n/LanguageProvider";
import { toggleStudyMark, useStudyMarks } from "@/lib/progress/study-marks";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { PaperFind } from "./PaperFind";
import { WordDetailSheet } from "./WordDetailSheet";
import { WordRegions } from "./WordRegions";
import { PageHeading } from "./material-shared";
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
  const restoringScroll = useScrollMemory(Boolean(data));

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
  const sheetTriggerRef = useRef<HTMLButtonElement | null>(null);
  // "Go to": every region is drawn at its true height for the jump, and the
  // browser remembers those heights once off-screen regions are skipped again.
  const [goingTo, setGoingTo] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (goingTo === null) return;
    document.getElementById(`world-region-${goingTo}`)?.scrollIntoView({ block: "start" });
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setGoingTo(null));
    });
    return () => cancelAnimationFrame(frame);
  }, [goingTo]);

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

  // Typing stays immediate; the several hundred rows below follow when the browser is free.
  const trimmedQuery = useDeferredValue(query).trim();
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

  // Restore focus to the details button cleanly after closing the sheet.
  useEffect(() => {
    if (!selectedEntry && sheetTriggerRef.current) {
      const btn = sheetTriggerRef.current;
      sheetTriggerRef.current = null;
      btn.focus();
    }
  }, [selectedEntry]);

  // Stable across renders, so the memoised rows below stay put.
  const handleToggleFlag = useCallback(
    async (id: string) => {
      setSavingFlagId(id);
      setFlagSaveError(null);
      try {
        await toggleStudyMark(id, "flagged");
      } catch {
        setFlagSaveError(t("Could not save flag. Check browser storage and retry."));
      } finally {
        setSavingFlagId(null);
      }
    },
    [t],
  );

  const handleOpenDetails = useCallback((entry: LearningEntry, trigger: HTMLButtonElement) => {
    sheetTriggerRef.current = trigger;
    setSelectedEntry(entry);
  }, []);

  const handleReveal = useCallback((id: string) => setRevealedIds((prev) => ({ ...prev, [id]: true })), []);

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
                  window.setTimeout(() => setGoingTo(value), 450);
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
        <WordRegions
          regions={filteredRegions}
          marks={study.marks}
          hideMeanings={hideMeanings}
          revealedIds={revealedIds}
          savingFlagId={savingFlagId}
          flagDisabled={study.isLoading || Boolean(study.error)}
          skipOffscreen={!restoringScroll && goingTo === null}
          onReveal={handleReveal}
          onToggleFlag={handleToggleFlag}
          onOpenDetails={handleOpenDetails}
        />
      )}

      <PronunciationNotice />

      <WordDetailSheet
        entry={selectedEntry}
        revision={revision}
        mark={selectedEntry ? study.marks[selectedEntry.locator.itemId] : undefined}
        studyUnavailable={study.isLoading || Boolean(study.error)}
        onClose={() => setSelectedEntry(null)}
      />
    </>
  );
}
