// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import r01 from "@/content/express/hsk-1/r01.json";
import { LevelPlayer } from "@/components/express/world/player/LevelPlayer";
import { PaperPlayer } from "@/components/express/world/player/PaperPlayer";
import { WorldPlayerRoute } from "@/components/express/world/player/WorldPlayerRoute";
import { DevicePronunciationProvider } from "@/components/pronunciation/Pronunciation";
import type { RegionContent, RegionItem } from "@/lib/express/world/items";
import { generatePinyinChoices } from "@/lib/express/world/pinyin-choice";
import type { ItemResponse } from "@/lib/express/world/scoring";
import { createPaperSession, setPaperResponse } from "@/lib/express/world/session";
import * as worldSessionStorage from "@/lib/express/world/session-storage";
import * as soundModule from "@/lib/express/world/sound";
import type { CastMember, RegionResponse, RegionWord } from "@/lib/express/world/types";
import { db } from "@/lib/storage/db.client";
import { clearSourceCache, sourceCache } from "@/lib/storage/source-cache";

const content = r01 as unknown as RegionContent;

const words: Record<string, RegionWord> = {
  "dc2-ec1-l01-v001": { id: "dc2-ec1-l01-v001", hanzi: "你", pinyin: "nǐ", meaning: "you (singular)", sourceHref: "/lessons/1", audio: "device-voice" },
  "dc2-ec1-l01-v002": { id: "dc2-ec1-l01-v002", hanzi: "好", pinyin: "hǎo", meaning: "good, fine, nice", sourceHref: "/lessons/1", audio: "device-voice" },
  "dc2-ec1-l01-v005": { id: "dc2-ec1-l01-v005", hanzi: "您", pinyin: "nín", meaning: "you (polite singular)", sourceHref: "/lessons/1", audio: "device-voice" },
  "dc2-ec1-l01-v008": { id: "dc2-ec1-l01-v008", hanzi: "零", pinyin: "líng", meaning: "zero", sourceHref: "/lessons/1", audio: "device-voice" },
  "dc2-ec1-l01-v009": { id: "dc2-ec1-l01-v009", hanzi: "一", pinyin: "yī", meaning: "one", sourceHref: "/lessons/1", audio: "device-voice" },
  "dc2-ec1-l01-v010": { id: "dc2-ec1-l01-v010", hanzi: "二", pinyin: "èr", meaning: "two", sourceHref: "/lessons/1", audio: "device-voice" },
  "dc2-ec1-l01-v011": { id: "dc2-ec1-l01-v011", hanzi: "五", pinyin: "wǔ", meaning: "five", sourceHref: "/lessons/1", audio: "device-voice" },
  "dc2-ec1-l01-v012": { id: "dc2-ec1-l01-v012", hanzi: "八", pinyin: "bā", meaning: "eight", sourceHref: "/lessons/1", audio: "device-voice" },
  "dc2-ec1-l01-v013": { id: "dc2-ec1-l01-v013", hanzi: "你们", pinyin: "nǐmen", meaning: "you (plural)", sourceHref: "/lessons/1", audio: "device-voice" },
  "dc2-ec1-l01-v014": { id: "dc2-ec1-l01-v014", hanzi: "老师", pinyin: "lǎoshī", meaning: "teacher", sourceHref: "/lessons/1", audio: "device-voice" },
};

const castList: CastMember[] = [
  { id: "ge-chan", name: "Ge-chan", hanzi: "小哥", pinyin: "Xiǎo Gē", bio: "Coach", protagonist: true },
  { id: "lin-lin", name: "Linlin", hanzi: "林林", pinyin: "Línlín", bio: "Classmate" },
];
const castById = new Map<string, CastMember>(castList.map((member) => [member.id, member]));

function rightResponse(item: RegionItem): ItemResponse {
  switch (item.type) {
    case "listen-choose":
    case "meaning-choice":
    case "reverse-choice":
    case "fill-blank":
    case "pinyin-choice":
    case "typed-pinyin":
      return item.answer;
    case "tone-listen":
      return item.answerTone;
    case "scramble":
      return [...item.answer];
    case "match-pairs":
      return Object.fromEntries(item.wordIds.map((id) => [id, id]));
    case "handwriting":
      return { mistakes: 0, completed: true };
  }
}

function wrongResponse(item: RegionItem): ItemResponse {
  switch (item.type) {
    case "listen-choose":
    case "meaning-choice":
    case "reverse-choice":
    case "fill-blank":
      return item.options.find((o) => o !== item.answer) ?? "WRONG";
    case "pinyin-choice":
      return generatePinyinChoices(item, words).find((o) => o !== item.answer) ?? "WRONG";
    case "typed-pinyin":
      return "zzzz";
    case "tone-listen":
      return item.answerTone === 1 ? 2 : 1;
    case "scramble":
      return [...item.tiles].reverse();
    case "match-pairs":
      return Object.fromEntries(item.wordIds.map((id, idx) => [id, item.wordIds[(idx + 1) % item.wordIds.length]]));
    case "handwriting":
      return { mistakes: 4, completed: true };
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function answerVisibleItem(item: RegionItem, right: boolean) {
  const val = right ? rightResponse(item) : wrongResponse(item);
  if (item.type === "typed-pinyin") {
    fireEvent.change(screen.getByRole("textbox", { name: "Pinyin answer" }), {
      target: { value: String(val) },
    });
    return;
  }
  if (item.type === "tone-listen") {
    const tone = Number(val);
    fireEvent.click(screen.getByRole("button", { name: tone === 5 ? /Neutral tone/ : new RegExp(`Tone ${tone}`) }));
    return;
  }
  if (item.type === "scramble") {
    for (const tile of val as string[]) {
      const btns = screen.getByRole("group", { name: "Word bank" }).querySelectorAll("button:not([disabled])");
      const match = Array.from(btns).find((b) => b.textContent?.includes(tile));
      expect(match).toBeTruthy();
      fireEvent.click(match!);
    }
    return;
  }
  if (item.type === "match-pairs") {
    const map = val as Record<string, string>;
    for (const id of item.wordIds) {
      const targetId = map[id];
      const leftBtn = Array.from(screen.getByRole("group", { name: "Chinese words" }).querySelectorAll("button"))
        .find((b) => b.textContent?.includes(words[id]?.hanzi ?? id));
      const rightBtn = Array.from(screen.getByRole("group", { name: "Meanings" }).querySelectorAll("button"))
        .find((b) => b.textContent?.includes(words[targetId]?.meaning ?? targetId));
      expect(leftBtn).toBeTruthy();
      expect(rightBtn).toBeTruthy();
      fireEvent.click(leftBtn!);
      fireEvent.click(rightBtn!);
    }
    return;
  }
  if (item.type === "handwriting") {
    return;
  }
  const choice = String(val);
  fireEvent.click(screen.getByRole("button", { name: new RegExp(escapeRegExp(choice)) }));
}

function stubSpeechAndAudio() {
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => [{ lang: "zh-CN", localService: true } as SpeechSynthesisVoice],
    speak: vi.fn(),
    cancel: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  vi.stubGlobal("SpeechSynthesisUtterance", class {
    text: string;
    constructor(text: string) {
      this.text = text;
    }
  });
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/hanzi-data/inventory.json")) {
      return new Response(JSON.stringify({ revision: "test", supported: [] }), { status: 200 });
    }
    return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
  }));
}

function makeFakeAudioContext() {
  const createOscillator = vi.fn(() => ({
    type: "sine",
    frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  }));
  const createGain = vi.fn(() => ({
    gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn(),
  }));
  const FakeAudioContext = vi.fn(function FakeCtx(this: Record<string, unknown>) {
    this.state = "running";
    this.currentTime = 0;
    this.destination = {};
    this.resume = vi.fn().mockResolvedValue(undefined);
    this.createOscillator = createOscillator;
    this.createGain = createGain;
  });
  return { FakeAudioContext, createOscillator };
}

beforeEach(async () => {
  localStorage.clear();
  await db.worldNodes.clear();
  await db.worldAttempts.clear();
  await db.worldSessions.clear();
  await clearSourceCache();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("LevelPlayer", () => {
  it("walks steps, plays instant SFX even with prefers-reduced-motion, completes into Dexie, and replays", async () => {
    stubSpeechAndAudio();
    const { FakeAudioContext, createOscillator } = makeFakeAudioContext();
    vi.stubGlobal("AudioContext", FakeAudioContext);
    vi.stubGlobal("matchMedia", vi.fn((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })));

    const soundSpy = vi.spyOn(soundModule, "playWorldSound");

    render(
      <DevicePronunciationProvider scope="level-test">
        <LevelPlayer
          region={content}
          words={words}
          castById={castById}
          planetId="hsk-1"
          order={1}
          levelIndex={1}
          lessonHref="/lessons/1"
          soundEnabled={true}
        />
      </DevicePronunciationProvider>,
    );

    const level1 = content.levels.find((l) => l.index === 1)!;
    expect(screen.getByText(level1.title)).toBeTruthy();

    let missedOnce = false;
    for (let index = 0; index < level1.steps.length; index++) {
      const step = level1.steps[index];
      if (step.kind === "practice") {
        const item = content.pool.find((p) => p.id === step.itemId)!;
        const shouldPass = missedOnce;
        missedOnce = true;
        answerVisibleItem(item, shouldPass);
        if (item.type === "typed-pinyin" || item.type === "scramble") {
          fireEvent.click(screen.getByRole("button", { name: "Check" }));
        }
        expect(screen.getByText(shouldPass ? "Correct" : "Not quite")).toBeTruthy();
        expect(document.querySelector(`[data-sprite="ge-chan"][data-mood="${shouldPass ? "cheer" : "worried"}"]`)).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Continue" }));
      } else {
        const label = index === level1.steps.length - 1 ? "Finish level" : "Next";
        fireEvent.click(screen.getByRole("button", { name: label }));
      }
    }

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Level complete" })).toBeTruthy();
    });

    // One miss: two stars, and Ge-chan is neutral on the result.
    expect(document.querySelector('[data-stars="2"] [data-sprite="ge-chan"][data-mood="neutral"]')).toBeTruthy();
    expect(screen.getByText("Just one miss. Two stars.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to region" }).getAttribute("href")).toBe("/express/hsk-1/r01");
    expect(soundSpy).toHaveBeenCalledWith("wrong", true);
    expect(soundSpy).toHaveBeenCalledWith("correct", true);
    expect(soundSpy).toHaveBeenCalledWith("levelClear", true);
    expect(createOscillator).toHaveBeenCalled();

    await waitFor(async () => {
      const saved = await db.worldNodes.get("hsk-1-r01-l1");
      expect(saved?.done).toBe(true);
      expect(saved?.stars).toBe(2);
    });

    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    expect(screen.getByText(`1 / ${level1.steps.length}`)).toBeTruthy();
  });
});

describe("PaperPlayer", () => {
  it("defers all feedback until submit in assessment mode, then shows full answer key and draws a new seed on retry", async () => {
    stubSpeechAndAudio();
    const soundSpy = vi.spyOn(soundModule, "playWorldSound");

    let initial = createPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "assessment",
      afterLevel: 3,
      seed: "assess-seed-1",
    });

    const nonHandwritingIndices = initial.items
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => item.type !== "handwriting");
    expect(nonHandwritingIndices.length).toBeGreaterThanOrEqual(2);

    const firstIdx = nonHandwritingIndices[0].idx;
    const secondIdx = nonHandwritingIndices[1].idx;
    for (let i = 0; i < initial.items.length; i++) {
      if (i !== firstIdx && i !== secondIdx) {
        initial = setPaperResponse(initial, initial.items[i].id, rightResponse(initial.items[i]));
      }
    }

    render(
      <DevicePronunciationProvider scope="assess-test">
        <PaperPlayer
          region={content}
          words={words}
          planetId="hsk-1"
          planetTitle="Lantern Haven"
          order={1}
          soundEnabled={true}
          initialSession={initial}
        />
      </DevicePronunciationProvider>,
    );

    expect(screen.getByText(`${initial.items.length} questions. A duel with the boss's shadow, to get ready.`)).toBeTruthy();
    expect(screen.getByText("You see your answers only at the end.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Start the duel" }));

    for (let pos = 0; pos < initial.items.length; pos++) {
      const item = initial.items[pos];
      if (pos === firstIdx || pos === secondIdx) {
        answerVisibleItem(item, pos !== firstIdx);
      }

      // Strictly zero per-question feedback or right/wrong SFX before submit
      expect(screen.queryByText("Correct")).toBeNull();
      expect(screen.queryByText("Missed")).toBeNull();
      expect(screen.queryByText("Not quite")).toBeNull();
      expect(soundSpy).not.toHaveBeenCalledWith("correct", expect.anything());
      expect(soundSpy).not.toHaveBeenCalledWith("wrong", expect.anything());

      if (pos < initial.items.length - 1) {
        fireEvent.click(screen.getByRole("button", { name: "Next" }));
      } else {
        fireEvent.click(screen.getByRole("button", { name: "Submit" }));
      }
    }

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Shadow duel complete" })).toBeTruthy();
    });
    expect(screen.getByRole("region", { name: "Answer key" })).toBeTruthy();
    expect(document.querySelectorAll("[data-answer-item]")).toHaveLength(initial.items.length);
    expect(soundSpy).toHaveBeenCalledWith("levelClear", true);

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(screen.getByText(`Question 1 of ${initial.items.length}`)).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Answer key" })).toBeNull();
  });

  it("handles boss fail (<75) with the triumphant boss and bossSurvives, and boss pass (>=75) with Seal, defeated art, and bossDefeated", async () => {
    stubSpeechAndAudio();
    const soundSpy = vi.spyOn(soundModule, "playWorldSound");

    let bossFail = createPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "boss",
      seed: "boss-seed-ui-1",
    });
    const lastIdx = bossFail.items.findLastIndex((item) => item.type !== "handwriting");
    let rightCount = 0;
    for (let i = 0; i < bossFail.items.length; i++) {
      if (i === lastIdx) continue;
      const item = bossFail.items[i];
      if (rightCount < 8) {
        bossFail = setPaperResponse(bossFail, item.id, rightResponse(item));
        rightCount++;
      } else {
        bossFail = setPaperResponse(bossFail, item.id, wrongResponse(item));
      }
    }

    const { unmount } = render(
      <DevicePronunciationProvider scope="boss-fail-test">
        <PaperPlayer
          region={content}
          words={words}
          planetId="hsk-1"
          planetTitle="Lantern Haven"
          order={1}
          soundEnabled={true}
          initialSession={{ ...bossFail, position: lastIdx }}
        />
      </DevicePronunciationProvider>,
    );

    expect(screen.getByText("12 questions. Beat it with 75% or more.")).toBeTruthy();
    expect(document.querySelector('[data-boss-art][data-state="idle"]')).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start the fight" }));

    answerVisibleItem(bossFail.items[lastIdx], false);

    for (let pos = lastIdx; pos < bossFail.items.length - 1; pos++) {
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
    }
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Boss not defeated" })).toBeTruthy();
    });
    expect(document.querySelector('[data-boss-art][data-state="triumphant"]')).toBeTruthy();
    expect(document.querySelector('[data-sprite="ge-chan"][data-mood="worried"]')).toBeTruthy();
    expect(document.querySelector('[data-slot="seal"]')).toBeNull();
    await waitFor(() => expect(soundSpy).toHaveBeenCalledWith("bossSurvives", true));
    expect(soundSpy).toHaveBeenCalledWith("shieldCrack", true);
    expect((await db.worldNodes.get("hsk-1-r01-boss"))?.done).not.toBe(true);
    unmount();

    // Now test passing boss (>=75%, e.g., 9/12 = 75%)
    let bossPass = createPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "boss",
      seed: "boss-seed-ui-2",
    });
    const hwIdx = bossPass.items.findIndex((i) => i.type === "handwriting");
    expect(hwIdx).toBeGreaterThanOrEqual(0);
    let full = 0;
    for (let i = 0; i < bossPass.items.length - 1; i++) {
      const item = bossPass.items[i];
      if (i === hwIdx) {
        bossPass = setPaperResponse(bossPass, item.id, { mistakes: 0, completed: true });
      } else if (full < 8) {
        bossPass = setPaperResponse(bossPass, item.id, rightResponse(item));
        full++;
      } else {
        bossPass = setPaperResponse(bossPass, item.id, wrongResponse(item));
      }
    }
    const finalItem = bossPass.items[bossPass.items.length - 1];
    if (finalItem.type === "handwriting") {
      bossPass = setPaperResponse(bossPass, finalItem.id, { mistakes: 0, completed: true });
    }

    render(
      <DevicePronunciationProvider scope="boss-pass-test">
        <PaperPlayer
          region={content}
          words={words}
          planetId="hsk-1"
          planetTitle="Lantern Haven"
          order={1}
          soundEnabled={true}
          initialSession={{ ...bossPass, position: bossPass.items.length - 1 }}
        />
      </DevicePronunciationProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Start the fight" }));
    if (finalItem.type !== "handwriting") {
      answerVisibleItem(finalItem, true);
    }
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Boss defeated" })).toBeTruthy();
    });
    expect(document.querySelector('[data-boss-art][data-state="defeated"]')).toBeTruthy();
    expect(document.querySelector('[data-sprite="ge-chan"][data-mood="cheer"]')).toBeTruthy();
    expect(document.querySelector('[data-slot="seal"]')).toBeTruthy();
    await waitFor(() => expect(soundSpy).toHaveBeenCalledWith("bossDefeated", true));
    expect((await db.worldNodes.get("hsk-1-r01-boss"))?.bestScore).toBeGreaterThanOrEqual(75);
  });
});

describe("WorldPlayerRoute offline fallback", () => {
  it("shows an actionable offline notice when uncached, and renders from Dexie sourceCache when cached", async () => {
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [],
      speak: vi.fn(),
      cancel: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal("navigator", { onLine: false });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    const { unmount } = render(
      <WorldPlayerRoute route={{ kind: "level", planetId: "hsk-1", order: 1, index: 1 }} />,
    );

    await waitFor(() => {
      expect(screen.getByText(/This region has not been cached on this device yet/)).toBeTruthy();
    });
    unmount();

    const regionEnvelope: { ok: true; data: RegionResponse } = {
      ok: true,
      data: {
        planet: { id: "hsk-1", hskLevel: 1, title: "HSK 1", status: "published", artId: "hsk-1" },
        region: { id: "hsk-1-r01", planetId: "hsk-1", bookId: "dc2-ec1", lessonId: "dc2-ec1-l01", lessonNumber: 1, order: 1, title: content.title, hook: content.hook ?? null },
        status: "authored",
        content,
        contentRevision: "test-rev",
        nodes: [
          { id: "hsk-1-r01-l1", kind: "level", index: 1 },
        ],
        words,
        cast: castList,
      },
    };

    const body = JSON.stringify({
      ...regionEnvelope,
      corpus_revision: "test-rev",
    });
    const nowMs = Date.now();
    await sourceCache.responses.put({
      url: "/api/corpus/express/regions/hsk-1/r01?lang=en",
      body,
      bytes: body.length,
      savedAt: nowMs,
      accessedAt: nowMs,
      revision: "test-rev",
    });

    render(
      <WorldPlayerRoute route={{ kind: "level", planetId: "hsk-1", order: 1, index: 1 }} />,
    );

    await waitFor(() => {
      expect(screen.getByText(content.levels[0].title)).toBeTruthy();
    });
  });

  it("surfaces retryable errors when persisting progress or submitting fails", async () => {
    stubSpeechAndAudio();
    const initial = createPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "assessment",
      afterLevel: 3,
      seed: "save-err-seed",
    });
    const lastIdx = initial.items.length - 1;
    let filled = initial;
    for (let i = 0; i < lastIdx; i++) {
      filled = setPaperResponse(filled, initial.items[i].id, rightResponse(initial.items[i]));
    }
    const persistSpy = vi
      .spyOn(worldSessionStorage, "persistPaperProgress")
      .mockRejectedValueOnce(new Error("quota"))
      .mockResolvedValue(undefined);
    const submitSpy = vi
      .spyOn(worldSessionStorage, "submitPaperAttempt")
      .mockRejectedValueOnce(new Error("write blocked"));

    render(
      <DevicePronunciationProvider scope="paper-save-err">
        <PaperPlayer
          region={content}
          words={words}
          planetId="hsk-1"
          planetTitle="Lantern Haven"
          order={1}
          soundEnabled={true}
          initialSession={{ ...filled, position: lastIdx }}
        />
      </DevicePronunciationProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Start the duel" }));
    answerVisibleItem(initial.items[lastIdx], true);
    expect(await screen.findByText("Could not save your progress on this device.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => {
      expect(screen.queryByText("Could not save your progress on this device.")).toBeNull();
    });
    expect(persistSpy).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByText("Could not save your answers on this device.")).toBeTruthy();
    expect(submitSpy).toHaveBeenCalledOnce();
  });
});
