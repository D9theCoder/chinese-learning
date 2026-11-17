"use client";

import { RestartIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ChoiceTile } from "@/components/ui/choice-tile";
import { ResultBand } from "@/components/ui/result-band";
import type { RegionItem } from "@/lib/express/world/items";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { WorldItemProps } from "./types";

type ScrambleItemType = Extract<RegionItem, { type: "scramble" }>;

export function ScrambleItem({
  item,
  mode,
  value,
  onChange,
  checkedResult,
  onContinue,
}: WorldItemProps<ScrambleItemType>) {
  const t = useT();
  const deferred = mode === "deferred";
  const answered = !deferred && Boolean(checkedResult);
  const placed = Array.isArray(value) ? (value as readonly string[]) : [];

  // Map each placed tile string to its index in item.tiles (supports duplicate safety if any).
  const remainingIndices: number[] = [];
  const placedSet = [...placed];
  for (let i = 0; i < item.tiles.length; i++) {
    const matchIndex = placedSet.indexOf(item.tiles[i]);
    if (matchIndex >= 0) {
      placedSet.splice(matchIndex, 1);
    } else {
      remainingIndices.push(i);
    }
  }

  function addTile(tile: string) {
    if (answered) return;
    onChange([...placed, tile]);
  }

  function removeTile(atIndex: number) {
    if (answered) return;
    onChange(placed.filter((_, idx) => idx !== atIndex));
  }

  function clearAll() {
    if (answered) return;
    onChange([]);
  }

  return (
    <div className="grid gap-3" data-slot="world-scramble">
      <div className="grid justify-items-center gap-1 text-center">
        <p className="m-0 text-(length:--type-label) text-muted-foreground">
          {t("Build the Chinese sentence")}
        </p>
        <h2 className="m-0 text-(length:--type-title-compact) leading-snug">{item.english}</h2>
      </div>

      <div
        className="flex min-h-14 flex-wrap items-center justify-center gap-2 rounded-(--radius) border border-border bg-surface/70 p-2.5"
        role="group"
        aria-label={t("Your sentence")}
      >
        {placed.length > 0 ? (
          placed.map((tile, index) => (
            <ChoiceTile
              key={`placed-${index}-${tile}`}
              variant="tile"
              lang="zh-Hans"
              className="min-h-11 px-3"
              aria-disabled={answered || undefined}
              state={
                deferred
                  ? "selected"
                  : checkedResult
                    ? checkedResult.correct
                      ? "correct"
                      : "incorrect"
                    : "selected"
              }
              onClick={() => removeTile(index)}
            >
              {tile}
            </ChoiceTile>
          ))
        ) : (
          <span className="text-(length:--type-label) text-muted-foreground">
            {t("Tap tiles below in order")}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label={t("Word bank")}>
        {item.tiles.map((tile, index) => {
          const isAvailable = remainingIndices.includes(index);
          return (
            <ChoiceTile
              key={`bank-${index}-${tile}`}
              variant="tile"
              lang="zh-Hans"
              className="min-h-11 px-3"
              disabled={!isAvailable || answered}
              aria-hidden={!isAvailable || undefined}
              state="default"
              onClick={() => addTile(tile)}
            >
              {tile}
            </ChoiceTile>
          );
        })}
        {placed.length > 0 && !answered ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("Clear sentence")}
            onClick={clearAll}
          >
            <RestartIcon aria-hidden="true" />
          </Button>
        ) : null}
      </div>

      {answered && checkedResult ? (
        <ResultBand
          outcome={checkedResult.correct ? "correct" : "incorrect"}
          message={<span lang="zh-Hans" className="font-hanzi font-semibold">{item.answer.join("")}</span>}
          action={
            onContinue ? (
              <Button onClick={onContinue} autoFocus>
                {t("Continue")}
              </Button>
            ) : null
          }
        />
      ) : null}
    </div>
  );
}
