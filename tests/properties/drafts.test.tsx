// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExerciseResponse } from "@/components/exercises/ExerciseResponse";
import { SelfRatedExercise } from "@/components/exercises/SelfRatedExercise";
import { db, type ExerciseAttempt } from "@/lib/storage/db.client";
import type { ExerciseDefinition } from "@/lib/exercises/types";

/** A stand-in for the attempts table that can be slow or full, so writes land late or
 * not at all. As in IndexedDB, writes to one table land in the order they were asked for. */
function slowStorage() {
  const stored = new Map<string, ExerciseAttempt>();
  const history: ExerciseAttempt[] = [];
  let delay = 0;
  let full = false;
  let free = 0;
  vi.spyOn(db.exerciseAttempts, "put").mockImplementation(((row: ExerciseAttempt) => {
    const fails = full;
    free = Math.max(free, Date.now() + delay);
    return new Promise((resolve, reject) => setTimeout(() => {
      if (fails) return reject(new Error("full"));
      stored.set(row.id, row);
      history.push(row);
      resolve(row.id);
    }, free - Date.now()));
  }) as never);
  vi.spyOn(db.exerciseAttempts, "where").mockReturnValue({
    equals: () => ({ sortBy: () => Promise.resolve([...stored.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) }),
  } as never);
  return { stored, history, set: (next: { delay: number; full: boolean }) => ({ delay, full } = next) };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const step = fc.oneof(
  { weight: 4, arbitrary: fc.record({ kind: fc.constant("type" as const), text: fc.constantFrom("a", "ab", "好", "你好") }) },
  { weight: 3, arbitrary: fc.record({ kind: fc.constant("wait" as const), ms: fc.constantFrom(0, 100, 299, 301, 900) }) },
  { weight: 2, arbitrary: fc.constant({ kind: "save" as const }) },
  fc.constant({ kind: "blur" as const }),
  fc.record({ kind: fc.constant("storage" as const), delay: fc.constantFrom(0, 50, 700), full: fc.boolean() }),
);

const forms = {
  "free text": { ui: <ExerciseResponse exerciseId="dc2-ec1-l09-ex01" />, save: "Save response" },
  "self-rated": {
    ui: <SelfRatedExercise definition={{ id: "dc2-ec1-l05-ex01", items: [], rows: [] } as unknown as ExerciseDefinition} />,
    save: "Save self-rated practice",
  },
};

function chooseOption(label: string, option: string) {
  fireEvent.click(screen.getByLabelText(label));
  fireEvent.click(screen.getByRole("option", { name: option }));
}
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
Element.prototype.scrollIntoView = () => {};

describe.each(Object.entries(forms))("saving a %s exercise", (name, { ui, save }) => {
  it("never rewrites a finished attempt, and never loses the last thing typed", async () => {
    await fc.assert(fc.asyncProperty(fc.array(step, { maxLength: 14 }), async (steps) => {
      vi.useFakeTimers();
      const storage = slowStorage();
      try {
        render(ui);
        await act(() => vi.advanceTimersByTimeAsync(0));
        const box = screen.getByRole("textbox");
        if (name === "self-rated") chooseOption("How did it go?", "Almost there");
        let typed = "";
        let count = 0;
        for (const action of steps) {
          // Every edit is distinct, so a stored answer names the edit that wrote it.
          if (action.kind === "type") fireEvent.change(box, { target: { value: (typed = `${action.text}${++count}`) } });
          if (action.kind === "blur") fireEvent.blur(box);
          if (action.kind === "wait") await act(() => vi.advanceTimersByTimeAsync(action.ms));
          if (action.kind === "storage") storage.set(action);
          if (action.kind === "save") fireEvent.click(screen.getByRole("button", { name: save }));
        }
        storage.set({ delay: 0, full: false });
        cleanup();
        await vi.advanceTimersByTimeAsync(2000);

        const finished = new Set<string>();
        for (const row of storage.history) {
          expect(finished.has(row.id) && !row.completed).toBe(false);
          if (row.completed) finished.add(row.id);
        }
        const failed = steps.some((action) => action.kind === "storage" && action.full);
        if (typed && !failed) expect([...storage.stored.values()].some((row) => row.answer === typed)).toBe(true);
      } finally {
        cleanup();
        vi.restoreAllMocks();
        vi.useRealTimers();
      }
    }), {
      numRuns: 150,
      // Saved again while the first save was still failing: the late failure reopened the finished attempt.
      examples: [[[
        { kind: "type", text: "a" }, { kind: "storage", delay: 50, full: true }, { kind: "save" },
        { kind: "storage", delay: 700, full: false }, { kind: "save" }, { kind: "wait", ms: 100 }, { kind: "type", text: "ab" },
      ]]],
    });
  }, 60_000);
});
