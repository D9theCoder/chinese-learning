"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { db, type WritingAttempt } from "@/lib/storage/db.client";

export type WritingStatus = "neutral" | "practiced" | "perfect";
export type WritingProgress = Record<string, WritingStatus>;

function compareAttempts(a: WritingAttempt, b: WritingAttempt): number {
  const aTime = Date.parse(a.completedAt);
  const bTime = Date.parse(b.completedAt);
  if (Number.isFinite(aTime) && Number.isFinite(bTime) && aTime !== bTime)
    return aTime < bTime ? -1 : 1;
  if (!Number.isFinite(aTime) || !Number.isFinite(bTime)) {
    if (a.completedAt !== b.completedAt)
      return a.completedAt < b.completedAt ? -1 : 1;
  }
  // Stable tie-breaker: among attempts at the same instant, the greatest ID
  // sorts last and is treated as the latest attempt.
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Returns the latest completed attempt, ignoring later incomplete attempts. */
export function latestCompletedWritingAttempt(
  attempts: readonly WritingAttempt[],
): WritingAttempt | undefined {
  let latest: WritingAttempt | undefined;
  for (const attempt of attempts) {
    if (!attempt.completed) continue;
    if (!latest || compareAttempts(latest, attempt) < 0) latest = attempt;
  }
  return latest;
}

/** Derives status from the latest completed attempt for one Han character. */
export function getCharacterWritingStatus(
  character: string,
  attempts: readonly WritingAttempt[],
): WritingStatus {
  const latest = latestCompletedWritingAttempt(
    attempts.filter((attempt) => attempt.character === character),
  );
  return statusFromAttempt(latest);
}

function statusFromAttempt(
  attempt: WritingAttempt | undefined,
): WritingStatus {
  if (!attempt) return "neutral";
  return attempt.totalMistakes === 0 ? "perfect" : "practiced";
}

function isHanCharacter(value: string): boolean {
  return /^\p{Script=Han}$/u.test(value);
}

/**
 * A word is complete only when every Han character has completed practice.
 * Any neutral character keeps the word neutral; perfect requires all perfect.
 */
export function getWordWritingStatus(
  word: string,
  progress: Readonly<Record<string, WritingStatus | undefined>>,
): WritingStatus {
  const characters = [...new Set([...word].filter(isHanCharacter))];
  if (!characters.length) return "neutral";
  const statuses = characters.map((character) => progress[character] ?? "neutral");
  if (statuses.some((status) => status === "neutral")) return "neutral";
  return statuses.every((status) => status === "perfect")
    ? "perfect"
    : "practiced";
}

/** Derives status for a requested collection of characters. */
export function deriveWritingProgress(
  characters: readonly string[],
  attempts: readonly WritingAttempt[],
): WritingProgress {
  const progress: WritingProgress = {};
  const requested = new Set(characters);
  const latestByCharacter = new Map<string, WritingAttempt>();
  for (const attempt of attempts) {
    if (!attempt.completed || !requested.has(attempt.character)) continue;
    const latest = latestByCharacter.get(attempt.character);
    if (!latest || compareAttempts(latest, attempt) < 0)
      latestByCharacter.set(attempt.character, attempt);
  }
  for (const character of requested) {
    progress[character] = statusFromAttempt(latestByCharacter.get(character));
  }
  return progress;
}

/**
 * Watches attempts for selected characters. Passing no list watches all
 * attempts; passing an empty list performs no table scan.
 */
export function useWritingProgress(chars?: readonly string[]) {
  const queryKey = chars === undefined ? undefined : JSON.stringify([...new Set(chars)]);
  const [retryKey, setRetryKey] = useState(0);
  const result = useLiveQuery(
    async () => {
      try {
        if (queryKey === undefined)
          return { attempts: await db.writingAttempts.toArray() };
        const requested = JSON.parse(queryKey) as string[];
        if (!requested.length) return { attempts: [] as WritingAttempt[] };
        return {
          attempts: await db.writingAttempts
            .where("character")
            .anyOf(requested)
            .toArray(),
        };
      } catch {
        return {
          attempts: [] as WritingAttempt[],
          error:
            "Saved writing progress could not be read. Check browser storage and retry.",
        };
      }
    },
    [queryKey, retryKey],
  );
  const requested = queryKey === undefined ? undefined : (JSON.parse(queryKey) as string[]);
  const attempts = result?.attempts ?? [];
  const resolvedChars = requested ?? [...new Set(attempts.map((item) => item.character))];
  return {
    progress: deriveWritingProgress(resolvedChars, attempts),
    isLoading: result === undefined,
    error: result?.error,
    retry: () => setRetryKey((value) => value + 1),
  };
}
