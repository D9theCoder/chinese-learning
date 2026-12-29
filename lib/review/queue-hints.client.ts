"use client";
import type { ExerciseMiss } from "./auto-queue";

// Kept apart from auto-queue.client so lessons and Settings do not load the review scheduler.
const settingKey = "review-auto-queue";
/** A per-device convenience like the theme: on unless the learner turns it off. */
export function autoQueueEnabled() {
  try {
    return localStorage.getItem(settingKey) !== "off";
  } catch {
    return true;
  }
}
export function setAutoQueueEnabled(enabled: boolean) {
  try {
    if (enabled) localStorage.removeItem(settingKey);
    else localStorage.setItem(settingKey, "off");
  } catch {
    // Storage is unavailable; the queue stays on for this visit.
  }
}

const missesKey = "review-exercise-misses";
const maxStoredMisses = 60;

/** Missed exercise answers waiting to feed the queue. Per device, like the
 * queue setting: it is a hint for what to introduce, not a learner record. */
export function readExerciseMisses(): ExerciseMiss[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(missesKey) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is ExerciseMiss =>
        typeof entry?.exerciseId === "string" && Array.isArray(entry.texts) && entry.texts.every((text: unknown) => typeof text === "string"),
    );
  } catch {
    return [];
  }
}

/** Records the latest scored attempt of one exercise: its missed Hanzi
 * answers replace the earlier ones, and a clean attempt clears them. */
export function recordExerciseMisses(exerciseId: string, texts: readonly string[]) {
  try {
    const rest = readExerciseMisses().filter((entry) => entry.exerciseId !== exerciseId);
    const next = texts.length ? [...rest, { exerciseId, texts }] : rest;
    localStorage.setItem(missesKey, JSON.stringify(next.slice(-maxStoredMisses)));
  } catch {
    // Storage is unavailable; the queue simply misses this hint.
  }
}
