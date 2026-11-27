"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChoiceTile } from "@/components/ui/choice-tile";
import { ResultBand } from "@/components/ui/result-band";
import type { RegionItem } from "@/lib/express/world/items";
import { scoreItem } from "@/lib/express/world/scoring";
import { useT } from "@/lib/i18n/LanguageProvider";
import { seededRandom, shuffle } from "@/lib/random";
import type { WorldItemProps } from "./types";

type MatchPairsItemType = Extract<RegionItem, { type: "match-pairs" }>;

function normalizeMap(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === "string") result[k] = v;
  }
  return result;
}

export function MatchPairsItem({
  item,
  words,
  mode,
  value,
  onChange,
  checkedResult,
  onCheck,
  onContinue,
  onSound,
}: WorldItemProps<MatchPairsItemType>) {
  const t = useT();
  const deferred = mode === "deferred";
  const currentMap = useMemo(() => normalizeMap(value), [value]);

  const { leftIds, rightIds } = useMemo(() => {
    const left = shuffle([...item.wordIds], seededRandom(`${item.id}:left`));
    const right = shuffle([...item.wordIds], seededRandom(`${item.id}:right`));
    if (right.length > 1 && right.every((id, idx) => id === left[idx])) {
      right.push(right.shift()!);
    }
    return { leftIds: left, rightIds: right };
  }, [item.id, item.wordIds]);

  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [wrongFlash, setWrongFlash] = useState<{ left: string; right: string } | null>(null);

  useEffect(() => {
    if (!wrongFlash) return;
    const timer = setTimeout(() => setWrongFlash(null), 550);
    return () => clearTimeout(timer);
  }, [wrongFlash]);

  const answeredInstant = !deferred && Boolean(checkedResult);

  function linkPair(leftId: string, rightId: string) {
    if (deferred) {
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(currentMap)) {
        if (k !== leftId && v !== rightId) next[k] = v;
      }
      next[leftId] = rightId;
      setSelectedLeft(null);
      setSelectedRight(null);
      onChange(next);
      return;
    }

    if (leftId === rightId) {
      const next = { ...currentMap, [leftId]: rightId };
      setSelectedLeft(null);
      setSelectedRight(null);
      onChange(next);
      if (item.wordIds.every((id) => next[id] === id)) {
        onCheck?.(next, scoreItem(item, next));
      } else {
        onSound?.("correct");
      }
    } else {
      setSelectedLeft(null);
      setSelectedRight(null);
      setWrongFlash({ left: leftId, right: rightId });
      onSound?.("wrong");
    }
  }

  function tapLeft(leftId: string) {
    if (answeredInstant) return;
    if (deferred && currentMap[leftId]) {
      const next = { ...currentMap };
      delete next[leftId];
      onChange(next);
      return;
    }
    if (!deferred && currentMap[leftId] === leftId) return;
    if (selectedRight) {
      linkPair(leftId, selectedRight);
    } else {
      setSelectedLeft((prev) => (prev === leftId ? null : leftId));
    }
  }

  function tapRight(rightId: string) {
    if (answeredInstant) return;
    if (deferred) {
      const existingLeft = Object.keys(currentMap).find((k) => currentMap[k] === rightId);
      if (existingLeft) {
        const next = { ...currentMap };
        delete next[existingLeft];
        onChange(next);
        return;
      }
    } else if (Object.values(currentMap).includes(rightId)) {
      return;
    }
    if (selectedLeft) {
      linkPair(selectedLeft, rightId);
    } else {
      setSelectedRight((prev) => (prev === rightId ? null : rightId));
    }
  }

  // Stable pair numbers 1..N in deferred mode based on leftIds order
  const deferredPairNumbers = useMemo(() => {
    const numbers = new Map<string, number>();
    let n = 1;
    for (const id of leftIds) {
      if (currentMap[id]) numbers.set(id, n++);
    }
    return numbers;
  }, [leftIds, currentMap]);

  return (
    <div className="grid gap-2.5" data-slot="world-match-pairs">
      <div className="text-center">
        <p className="m-0 text-(length:--type-label) text-muted-foreground">
          {t("Match each Chinese word to its meaning")}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2.5" role="group" aria-label={t("Pairs")}>
        <div className="grid auto-rows-fr gap-2" role="group" aria-label={t("Chinese words")}>
          {leftIds.map((id) => {
            const word = words[id];
            const paired = Boolean(currentMap[id]);
            const pairNum = deferred ? deferredPairNumbers.get(id) : undefined;
            const state = deferred
              ? paired || selectedLeft === id
                ? "selected"
                : "default"
              : currentMap[id] === id
                ? "correct"
                : wrongFlash?.left === id
                  ? "incorrect"
                  : selectedLeft === id
                    ? "selected"
                    : "default";
            return (
              <ChoiceTile
                key={`left-${id}`}
                lang="zh-Hans"
                className="min-h-11 justify-center px-2.5 text-center"
                keyHint={pairNum}
                aria-disabled={(!deferred && currentMap[id] === id) || undefined}
                state={state}
                onClick={() => tapLeft(id)}
              >
                {word?.hanzi ?? id}
              </ChoiceTile>
            );
          })}
        </div>
        <div className="grid auto-rows-fr gap-2" role="group" aria-label={t("Meanings")}>
          {rightIds.map((id) => {
            const word = words[id];
            const linkedLeft = Object.keys(currentMap).find((k) => currentMap[k] === id);
            const pairNum = deferred && linkedLeft ? deferredPairNumbers.get(linkedLeft) : undefined;
            const state = deferred
              ? linkedLeft || selectedRight === id
                ? "selected"
                : "default"
              : linkedLeft === id
                ? "correct"
                : wrongFlash?.right === id
                  ? "incorrect"
                  : selectedRight === id
                    ? "selected"
                    : "default";
            return (
              <ChoiceTile
                key={`right-${id}`}
                className="min-h-11 justify-center px-2.5 text-center text-(length:--type-label)"
                keyHint={pairNum}
                aria-disabled={(!deferred && linkedLeft === id) || undefined}
                state={state}
                onClick={() => tapRight(id)}
              >
                {word?.meaning ?? id}
              </ChoiceTile>
            );
          })}
        </div>
      </div>

      {answeredInstant && checkedResult ? (
        <ResultBand
          outcome={checkedResult.correct ? "correct" : "incorrect"}
          message={t("All pairs matched.")}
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
