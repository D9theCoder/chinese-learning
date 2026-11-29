"use client";

import { memo, type CSSProperties } from "react";
import Link from "next/link";
import { BookmarkIcon, ChevronRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PinyinText } from "@/components/ui/pinyin-text";
import { Seal } from "@/components/ui/seal";
import { T } from "@/components/ui/T";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { prefetchExamples } from "@/components/source/VocabularyExamples";
import { object, text } from "@/lib/corpus/content";
import { worldHref } from "@/lib/express/routes";
import type { LearningEntry, WorldWordsResponse } from "@/lib/express/types";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { StudyMarks } from "@/lib/progress/study-marks";
import { cn } from "cn";

export type ShownRegion = WorldWordsResponse["regions"][number] & { visibleCount: number; isCleared: boolean };

type RowActions = {
  onReveal: (id: string) => void;
  onToggleFlag: (id: string) => void;
  onOpenDetails: (entry: LearningEntry, trigger: HTMLButtonElement) => void;
};

type RegionsProps = RowActions & {
  regions: readonly ShownRegion[];
  marks: StudyMarks;
  hideMeanings: boolean;
  revealedIds: Readonly<Record<string, true>>;
  savingFlagId: string | null;
  flagDisabled: boolean;
  /** Lets the browser skip layout and paint for regions that are off screen. */
  skipOffscreen: boolean;
};

/**
 * A region's height before the browser has drawn it, from the measured header
 * (about 210px with its gaps), word row (82px) and group title (36px).
 */
const estimatedHeight = (region: ShownRegion) => 210 + region.visibleCount * 82 + region.groups.length * 36;

// The negative margin and matching padding keep focus rings inside the paint containment.
const regionClass =
  "grid scroll-mt-20 gap-3 -mx-1.5 -my-1 px-1.5 py-1 [contain-intrinsic-height:auto_var(--region-height)]";

const WordRow = memo(function WordRow({
  entry,
  flagged,
  revealed,
  saving,
  flagDisabled,
  onReveal,
  onToggleFlag,
  onOpenDetails,
}: RowActions & { entry: LearningEntry; flagged: boolean; revealed: boolean; saving: boolean; flagDisabled: boolean }) {
  const t = useT();
  const id = entry.locator.itemId;
  const hanzi = text(entry.record.hanzi) ?? t("Word");
  const pinyin = text(entry.record.pinyin);
  const meaning = text(object(entry.record.definitions).en) ?? entry.english.text;
  return (
    <li data-flagged={flagged} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-1 py-1.5">
      <div className="grid min-w-0">
        <Button
          type="button"
          variant="ghost"
          aria-label={t("Details for {word}", { word: hanzi })}
          className="h-auto min-h-11 w-fit flex-wrap items-baseline justify-start gap-x-3 px-0! py-0! text-left font-normal"
          onPointerDown={() => prefetchExamples(text(entry.record.hanzi), entry.locator.lessonNumber)}
          onClick={(event) => onOpenDetails(entry, event.currentTarget)}
        >
          <span className="zh text-(length:--type-chinese) leading-tight" lang="zh-Hans">{hanzi}</span>
          {pinyin ? <span className="pinyin text-(length:--type-label)"><PinyinText>{pinyin}</PinyinText></span> : null}
        </Button>
        {revealed ? (
          <p className="m-0 -mt-1.5 pb-2 text-(length:--type-label)">
            {meaning ?? <span className="text-muted-foreground"><T>Meaning not supplied</T></span>}
          </p>
        ) : (
          <Button type="button" variant="link" className="h-auto min-h-11 w-fit p-0!" onClick={() => onReveal(id)}>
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
          disabled={saving || flagDisabled}
          onClick={() => onToggleFlag(id)}
        >
          <BookmarkIcon size={20} fill={flagged ? "currentColor" : "none"} aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
});

/**
 * The word list itself. Memoised so that opening a word's sheet, which changes
 * only the page's state, does not redraw several hundred rows.
 */
export const WordRegions = memo(function WordRegions({
  regions,
  marks,
  hideMeanings,
  revealedIds,
  savingFlagId,
  flagDisabled,
  skipOffscreen,
  onReveal,
  onToggleFlag,
  onOpenDetails,
}: RegionsProps) {
  const t = useT();
  return (
    <div className="grid gap-8">
      {regions.map((region) => {
        const zhTitle = text(region.lessonTitle.zh);
        const pyTitle = text(region.lessonTitle.pinyin);
        const enTitle = text(region.lessonTitle.en);
        const regionTitle = region.title ?? t("Region {order}", { order: region.order });
        return (
          <section
            key={region.id}
            id={`world-region-${region.order}`}
            data-scroll-anchor=""
            aria-labelledby={`world-region-heading-${region.order}`}
            className={cn(regionClass, skipOffscreen && "[content-visibility:auto]")}
            style={{ "--region-height": `${estimatedHeight(region)}px` } as CSSProperties}
          >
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
                    return (
                      <WordRow
                        key={id}
                        entry={entry}
                        flagged={Boolean(marks[id]?.flagged)}
                        revealed={!hideMeanings || Boolean(revealedIds[id])}
                        saving={savingFlagId === id}
                        flagDisabled={flagDisabled}
                        onReveal={onReveal}
                        onToggleFlag={onToggleFlag}
                        onOpenDetails={onOpenDetails}
                      />
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
});
