import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { hasPlaceholders } from "./placeholders";
import catalog from "@/lib/i18n/messages.id.json";
import { lessonIdFor, lessonBookIds } from "@/lib/corpus/ids";
import { translate } from "@/lib/i18n";
import { createDeviceSpeech, mandarinVoice, mandarinVoices, preferredVoice, type SpeechState } from "@/lib/express/speech";
import { defaultVoiceSettings } from "@/lib/express/voice-settings";
import { deriveWritingProgress, getWordWritingStatus, latestCompletedWritingAttempt, type WritingStatus } from "@/lib/progress/writing";
import { exerciseMissWordIds, queueAllowance, QUEUE_TARGET, rankQueue, writingReserve, type QueueWord } from "@/lib/review/auto-queue";
import { summarizeReviewCards } from "@/lib/review/summary";
import type { ReviewCard, WritingAttempt } from "@/lib/storage/db.client";
import { PracticeSession } from "@/lib/writing/practice-model";
import { attemptXp, summarizePractice, xpPerLevel } from "@/lib/writing/practice-stats";

const shuffled = <T,>(items: readonly T[]) => fc.shuffledSubarray([...items], { minLength: items.length });

describe("writing progress", () => {
  const attempt = fc.record({
    id: fc.uuid(), character: fc.constantFrom("你", "好", "学"), completed: fc.boolean(), totalMistakes: fc.nat(3),
    completedAt: fc.integer({ min: 0, max: 5 }).map((day) => new Date(2026, 0, 1 + day, 12).toISOString()),
    // A character always has the same number of strokes.
  }).map((row) => ({ ...row, totalStrokes: { 你: 7, 好: 6, 学: 8 }[row.character] })) as fc.Arbitrary<WritingAttempt>;
  const attempts = fc.uniqueArray(attempt, { selector: ({ id }) => id, maxLength: 12 });

  it("does not depend on the order attempts are read in", async () => {
    await fc.assert(fc.property(attempts.chain((list) => fc.tuple(fc.constant(list), shuffled(list))), ([list, mixed]) => {
      const characters = ["你", "好", "学"];
      expect(deriveWritingProgress(characters, mixed)).toEqual(deriveWritingProgress(characters, list));
      expect(latestCompletedWritingAttempt(mixed)).toEqual(latestCompletedWritingAttempt(list));
      const now = new Date(2026, 0, 6, 20);
      expect(summarizePractice(mixed, now)).toEqual(summarizePractice(list, now));
    }));
  });

  it("is not undone by an attempt that was left unfinished", async () => {
    await fc.assert(fc.property(attempts, attempt, (list, extra) => {
      expect(deriveWritingProgress([extra.character], [...list, { ...extra, completed: false }])).toEqual(deriveWritingProgress([extra.character], list));
    }));
  });

  it("calls a word done only when each of its characters is", async () => {
    const status = fc.constantFrom<WritingStatus | undefined>("neutral", "practiced", "perfect", undefined);
    await fc.assert(fc.property(fc.array(fc.constantFrom("你", "好", "学", "，", "a"), { maxLength: 5 }), fc.record({ 你: status, 好: status, 学: status }), (letters, progress) => {
      const own = letters.filter((letter) => letter in progress).map((letter) => progress[letter as "你"] ?? "neutral");
      const expected = !own.length || own.includes("neutral") ? "neutral" : own.every((value) => value === "perfect") ? "perfect" : "practiced";
      expect(getWordWritingStatus(letters.join(""), progress)).toBe(expected);
    }));
  });

  it("never pays twice for one character on one day, and levels add up", async () => {
    await fc.assert(fc.property(attempts, (list) => {
      const summary = summarizePractice(list, new Date(2026, 0, 6, 20));
      expect((summary.level - 1) * xpPerLevel + summary.levelXp).toBe(summary.xp);
      expect(summary.levelXp).toBeLessThan(xpPerLevel);
      expect(summarizePractice([...list, ...list], new Date(2026, 0, 6, 20))).toEqual(summary);
      expect(summary.xp).toBeLessThanOrEqual(list.filter(({ completed }) => completed).reduce((total, entry) => total + attemptXp(entry), 0));
    }));
  });

  it("records one attempt per practice, and nothing after it is over", async () => {
    const event = fc.oneof(fc.record({ kind: fc.constant("stroke"), at: fc.nat(11) }), fc.record({ kind: fc.constant("mistake"), at: fc.nat(9) }), fc.constantFrom({ kind: "hint", at: 0 }, { kind: "finish", at: 0 }));
    await fc.assert(fc.property(fc.array(event, { maxLength: 30 }), (events) => {
      const session = new PracticeSession("好", 12, "r");
      const saved: WritingAttempt[] = [];
      let strokes = 0;
      for (const { kind, at } of events) {
        if (kind === "stroke") session.correct(at, session.mistakes);
        if (kind === "mistake") session.mistake(session.mistakes + at);
        if (kind === "hint") session.hint();
        if (kind === "finish") saved.push(...[session.finish(true)].filter((entry) => entry !== null));
        expect(session.completedStrokes).toBeGreaterThanOrEqual(strokes);
        strokes = session.completedStrokes;
        if (saved.length) expect([saved[0].totalMistakes, saved[0].hintCount]).toEqual([session.mistakes, session.hints]);
      }
      expect(saved.length).toBeLessThanOrEqual(1);
    }));
  });
});

describe("review queue", () => {
  // The same lesson number exists in every book, so the lessons differ by book too.
  const lessonIds = lessonBookIds.flatMap((book) => [1, 2].map((number) => lessonIdFor(number, book)));
  const word = fc.record({ id: fc.integer({ min: 1, max: 30 }).map((n) => `w${n}`), hanzi: fc.constantFrom("你好", "学习", "好", "再见", "中"), lessonId: fc.constantFrom(...lessonIds), kind: fc.constantFrom("vocab" as const, "grammar" as const), sectionId: fc.constantFrom("s1", "s2") });
  const words = fc.uniqueArray(word, { selector: ({ id }) => id, maxLength: 20 }) as fc.Arbitrary<QueueWord[]>;
  const some = (values: string[]) => fc.subarray(values).map((list) => new Set(list));
  const ids = Array.from({ length: 30 }, (_, index) => `w${index + 1}`);
  const signals = fc.record({
    missed: fc.dictionary(fc.constantFrom(...ids), fc.nat(6)), missedExercises: fc.array(fc.constantFrom(...ids), { maxLength: 8 }), flagged: some(ids),
    mistakeCharacters: some(["你", "学", "中"]), studiedLessons: some(lessonIds), studiedSections: some(["s1", "s2"]),
  });

  it("offers each word once, never one already enrolled or one without a reason, best first", async () => {
    await fc.assert(fc.property(words, signals, some(ids), (list, given, enrolled) => {
      const picks = rankQueue(list, given, enrolled);
      expect(new Set(picks.map(({ word: { id } }) => id)).size).toBe(picks.length);
      const vocab = picks.filter(({ word: { kind } }) => kind === "vocab").map(({ word: { hanzi } }) => hanzi);
      expect(new Set(vocab).size).toBe(vocab.length);
      picks.forEach((pick, index) => {
        expect(enrolled.has(pick.word.id)).toBe(false);
        expect(pick.score).toBeGreaterThan(0);
        if (index) expect(pick.score).toBeLessThanOrEqual(picks[index - 1].score);
      });
      expect(rankQueue(list, { missed: {}, flagged: new Set(), mistakeCharacters: new Set(), studiedLessons: new Set() }, enrolled)).toEqual([]);
    }));
  });

  it("maps a missed answer only to words of its own lesson that it contains", async () => {
    await fc.assert(fc.property(words, fc.array(fc.constantFrom("你好", "我学习中文", "x"), { maxLength: 3 }), fc.option(fc.constantFrom(...lessonIds)), (list, texts, lesson) => {
      const found = exerciseMissWordIds([{ exerciseId: "e", texts }], list, () => lesson);
      for (const id of found) {
        const entry = list.find((item) => item.id === id)!;
        expect([entry.kind, entry.lessonId]).toEqual(["vocab", lesson]);
        expect(texts.some((text) => text.includes(entry.hanzi))).toBe(true);
      }
      if (lesson === null) expect(found).toEqual([]);
    }));
  });

  const card = fc.record({ due: fc.integer({ min: 0, max: 100 }), suspended: fc.boolean(), reps: fc.nat(2) }).map(({ due, suspended, reps }) => ({ due, suspended, card: { reps } }) as unknown as ReviewCard);

  it("counts every card as due, waiting or paused, and never asks for more than its target", async () => {
    await fc.assert(fc.property(fc.array(card, { maxLength: 40 }), fc.integer({ min: 0, max: 100 }), (cards, now) => {
      const summary = summarizeReviewCards(cards, now);
      const future = cards.filter((entry) => !entry.suspended && entry.due > now);
      expect(summary.due.length + summary.paused + future.length).toBe(summary.enrolled);
      expect(summary.nextDueAt === null).toBe(future.length === 0);
      if (summary.nextDueAt !== null) expect(future.every(({ due }) => due >= summary.nextDueAt!)).toBe(true);
      const room = queueAllowance(cards);
      expect(room).toBeGreaterThanOrEqual(0);
      expect(room).toBeLessThanOrEqual(QUEUE_TARGET);
      const reserve = writingReserve([{ character: "你", sourceItemId: "a" }, { character: "你", sourceItemId: "b" }, { character: "好" }], new Set(), room, 5);
      expect(reserve).toBe(Math.min(1, room));
    }));
  });
});

describe("device speech", () => {
  const lang = fc.constantFrom("zh-CN", "zh_CN", "zh_CN_#Hans", "zh_TW_#Hant", "cmn-CN", "zh-Hans", "zh-HK", "zh_HK_#Hant", "yue-CN", "yue", "en-US", "ja-JP", "zh");
  const voice = fc.record({ lang, localService: fc.boolean(), voiceURI: fc.uuid(), name: fc.string() }) as unknown as fc.Arbitrary<SpeechSynthesisVoice>;

  it("speaks Mandarin only, from this device unless another voice was chosen", async () => {
    await fc.assert(fc.property(fc.array(voice, { maxLength: 8 }), fc.nat(), (voices, pick) => {
      for (const { lang: tag } of mandarinVoices(voices)) expect(tag).not.toMatch(/HK|yue|en|ja/);
      const automatic = mandarinVoice(voices);
      if (automatic) expect(automatic.localService).toBe(true);
      expect(Boolean(automatic)).toBe(mandarinVoices(voices).some(({ localService }) => localService));
      const chosen = voices[pick % Math.max(1, voices.length)];
      const used = preferredVoice(voices, { ...defaultVoiceSettings, voice: chosen?.voiceURI ?? null } as never);
      if (chosen && mandarinVoices(voices).includes(chosen)) expect(used).toBe(chosen);
      else expect(used).toBe(automatic);
    }));
  });

  it("keeps Latin letters out of what it says and every Chinese character in", async () => {
    const part = fc.constantFrom("你好", "吗", "(nǐ hǎo)", "（ma）", "HSK", "Dàwèi", " ", "，", "。", "(你)", "Xī'ān", "ü", "a\u0301");
    await fc.assert(fc.property(fc.array(part, { maxLength: 8 }), (parts) => {
      let said = "";
      const engine = { getVoices: () => [{ lang: "zh-CN", localService: true }], speak: (request: { text: string }) => { said = request.text; }, cancel() {}, addEventListener() {}, removeEventListener() {} };
      createDeviceSpeech(engine as never, (text) => ({ text }) as never, () => {}).speak("x", parts.join(""));
      const hanzi = (text: string) => (text.match(/\p{Script=Han}/gu) ?? []).join("");
      expect(said).not.toMatch(/\p{Script=Latin}/u);
      expect(hanzi(said)).toBe(hanzi(parts.join("")));
    }));
  });

  it("shows as speaking only the last word asked for, through any order of events", async () => {
    vi.useFakeTimers();
    try {
      await fc.assert(fc.property(fc.array(fc.oneof(fc.record({ kind: fc.constant("speak"), id: fc.constantFrom("a", "b", "c") }), fc.record({ kind: fc.constantFrom("end", "error", "stop", "wait"), id: fc.constant("") })), { maxLength: 20 }), fc.boolean(), (events, busy) => {
        let state: SpeechState | undefined;
        const requests: SpeechSynthesisUtterance[] = [];
        const engine = { speaking: busy, getVoices: () => [{ lang: "zh-CN", localService: true }], speak() {}, cancel() {}, addEventListener() {}, removeEventListener() {} };
        const speech = createDeviceSpeech(engine as never, (text) => { const request = { text } as SpeechSynthesisUtterance; requests.push(request); return request; }, (next) => { state = next; });
        let active: string | null = null;
        for (const { kind, id } of events) {
          if (kind === "speak") { speech.speak(id, "你"); active = active === id ? null : id; }
          if (kind === "stop") { speech.stop(); active = null; }
          if (kind === "wait") vi.advanceTimersByTime(100);
          // Callbacks of every request but the last are stale and must change nothing.
          if (kind === "end" || kind === "error") for (const stale of requests.slice(0, -1)) (kind === "end" ? stale.onend : stale.onerror)?.call(stale, {} as never);
          expect(state?.active ?? null).toBe(active);
          expect(state?.status === "speaking").toBe(active !== null);
        }
      }));
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("interface translations", () => {
  it("carry the same placeholders as the English they replace, for the whole catalogue", () => {
    const broken = Object.entries(catalog).filter(([english, translated]) => !hasPlaceholders(english, translated));
    expect(broken).toEqual([]);
  });

  it("treat only their own words as words: nothing inherited from Object", async () => {
    const inherited = Object.getOwnPropertyNames(Object.prototype);
    await fc.assert(fc.property(fc.oneof(fc.constantFrom(...inherited), fc.string()), fc.dictionary(fc.constantFrom("count", "name"), fc.string()), (name, params) => {
      expect(translate({}, name, params)).toBe(name.replace(/\{(\w+)\}/gu, (match, key: string) => (Object.hasOwn(params, key) ? params[key as "name"] : match)));
      if (/^\w+$/.test(name) && !Object.hasOwn(params, name)) expect(translate(undefined, `{${name}}`, params)).toBe(`{${name}}`);
    }));
  });

  it("put a value in as it is, whatever characters it has", async () => {
    await fc.assert(fc.property(fc.string(), (value) => {
      expect(translate(undefined, "a {name} b", { name: value })).toBe(`a ${value} b`);
    }));
  });
});
