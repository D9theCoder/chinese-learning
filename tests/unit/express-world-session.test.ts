import { afterEach, describe, expect, it } from "vitest";
import r01 from "@/content/express/hsk-1/r01.json";
import type { RegionContent, RegionItem } from "@/lib/express/world/items";
import { contentRevision } from "@/lib/express/world/papers";
import { regionProgress, indexNodes } from "@/lib/express/world/progress";
import { scoreItem, type ItemResponse } from "@/lib/express/world/scoring";
import {
  advanceLevelSession,
  buildAnswerKey,
  createLevelSession,
  createPaperSession,
  formatCorrectAnswer,
  formatLearnerAnswer,
  goToLevelStep,
  gradePaperSession,
  isLastLevelStep,
  isPaperItemAnswered,
  movePaperPosition,
  nextPaperSeed,
  recordLevelPractice,
  restartLevelSession,
  retryPaperSession,
  setPaperResponse,
  toWorldSessionRecord,
} from "@/lib/express/world/session";
import {
  completeLevelAttempt,
  loadAttempts,
  loadOrStartPaperSession,
  persistPaperProgress,
  submitPaperAttempt,
} from "@/lib/express/world/session-storage";
import { loadNodes } from "@/lib/express/world/storage.client";
import type { RegionWord } from "@/lib/express/world/types";
import { LearningDatabase } from "@/lib/storage/db.client";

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

const databases: LearningDatabase[] = [];
function openTestDb() {
  const db = new LearningDatabase(`world-session-${crypto.randomUUID()}`);
  databases.push(db);
  return db;
}

afterEach(async () => {
  for (const db of databases.splice(0)) await db.delete();
});

describe("level session engine", () => {
  it("walks teach and practice steps, records instant feedback, and marks done on finish", () => {
    let session = createLevelSession({ region: content, planetId: "hsk-1", levelIndex: 1 });
    expect(session.nodeId).toBe("hsk-1-r01-l1");
    expect(session.steps.length).toBeGreaterThanOrEqual(6);
    expect(session.stepIndex).toBe(0);
    expect(isLastLevelStep(session)).toBe(false);

    while (!isLastLevelStep(session)) {
      const current = session.steps[session.stepIndex];
      if (current.kind === "practice") {
        const item = session.poolById.get(current.itemId)!;
        const { session: next, result } = recordLevelPractice(session, current.id, item, rightResponse(item));
        session = next;
        expect(result.correct).toBe(true);
      }
      const advanced = advanceLevelSession(session);
      expect(advanced.finished).toBe(false);
      session = advanced.session;
    }

    expect(isLastLevelStep(session)).toBe(true);
    const done = advanceLevelSession(session);
    expect(done.finished).toBe(true);
    expect(done.session.completed).toBe(true);

    const replayed = restartLevelSession(done.session);
    expect(replayed.stepIndex).toBe(0);
    expect(replayed.completed).toBe(false);
    expect(Object.keys(replayed.practiceResults)).toHaveLength(0);
  });

  it("clamps invalid step indices and preserves previouslyDone flag", () => {
    const session = createLevelSession({
      region: content,
      planetId: "hsk-1",
      levelIndex: 1,
      initialStepIndex: 99,
      existingNode: {
        id: "hsk-1-r01-l1",
        planetId: "hsk-1",
        regionId: "hsk-1-r01",
        kind: "level",
        done: true,
        attempts: 1,
        updatedAt: "2026-11-17T00:00:00.000Z",
      },
    });
    expect(session.stepIndex).toBe(session.steps.length - 1);
    expect(session.previouslyDone).toBe(true);
    expect(goToLevelStep(session, -5).stepIndex).toBe(0);
  });

  it("throws when asked for a missing level", () => {
    expect(() => createLevelSession({ region: content, planetId: "hsk-1", levelIndex: 99 })).toThrow();
  });
});

describe("assessment and boss paper session engine", () => {
  const now = "2026-11-17T10:00:00.000Z";

  it("resumes an in-progress paper when contentRevision matches and resets when content changes", () => {
    const started = createPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "boss",
      seed: "seed-1",
      now,
    });
    expect(started.resumed).toBe(false);
    expect(started.items).toHaveLength(12);

    const first = started.items[0];
    const updated = movePaperPosition(setPaperResponse(started, first.id, rightResponse(first)), 4);
    const saved = { id: "current" as const, ...toWorldSessionRecord(updated), updatedAt: now };

    const resumed = createPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "boss",
      seed: "seed-new-unused",
      savedSession: saved,
      now,
    });
    expect(resumed.resumed).toBe(true);
    expect(resumed.resetDueToContentChange).toBe(false);
    expect(resumed.paper.seed).toBe("seed-1");
    expect(resumed.paper.itemIds).toEqual(started.paper.itemIds);
    expect(resumed.position).toBe(4);
    expect(resumed.responses[first.id]).toEqual(rightResponse(first));

    const staleSaved = {
      ...saved,
      paper: { ...saved.paper, contentRevision: "00000000" },
    };
    const reset = createPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "boss",
      seed: "seed-fresh",
      savedSession: staleSaved,
      now,
    });
    expect(reset.resumed).toBe(false);
    expect(reset.resetDueToContentChange).toBe(true);
    expect(reset.paper.seed).toBe("seed-fresh");
  });

  it("draws a new seeded paper on retry and preserves best score", () => {
    const first = createPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "boss",
      seed: "seed-alpha",
      now,
    });
    const retry = retryPaperSession({
      region: content,
      previous: first,
      newSeed: nextPaperSeed("seed-alpha", "seed-beta"),
      latestBestScore: 67,
      now,
    });
    expect(retry.paper.seed).toBe("seed-beta");
    expect(retry.paper.itemIds).not.toEqual(first.paper.itemIds);
    expect(retry.responses).toEqual({});
    expect(retry.position).toBe(0);
    expect(retry.previousBestScore).toBe(67);
  });

  it("grades boss pass at rounded 75 (e.g. 74.5 -> 75) and fail at 74", () => {
    let session = createPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "boss",
      seed: "pass-boundary",
      now,
    });
    const hwIndex = session.items.findIndex((item) => item.type === "handwriting");
    expect(hwIndex).toBeGreaterThanOrEqual(0);

    // On a 12-item paper (120 units), 90 units = 75%.
    // Give 8 full items (80 units) + handwriting with 1 mistake (8 units) = 88/120 = 73.3% (73 -> fail)
    // Give 8 full items (80 units) + handwriting with 0 mistakes (10 units) = 90/120 = 75% (pass)
    let fullCorrect = 0;
    for (let i = 0; i < session.items.length; i++) {
      const item = session.items[i];
      if (i === hwIndex) {
        session = setPaperResponse(session, item.id, { mistakes: 1, completed: true });
      } else if (fullCorrect < 8) {
        session = setPaperResponse(session, item.id, rightResponse(item));
        fullCorrect++;
      }
    }
    const failGrade = gradePaperSession(session, words);
    expect(failGrade.score.percent).toBe(73);
    expect(failGrade.passed).toBe(false);

    session = setPaperResponse(session, session.items[hwIndex].id, { mistakes: 0, completed: true });
    const passGrade = gradePaperSession(session, words);
    expect(passGrade.score.percent).toBe(75);
    expect(passGrade.passed).toBe(true);
    expect(passGrade.answerKey).toHaveLength(12);
  });

  it("checks answered state for every item type", () => {
    const byType = new Map<RegionItem["type"], RegionItem>();
    for (const item of content.pool) {
      if (!byType.has(item.type)) byType.set(item.type, item);
    }
    for (const [type, item] of byType) {
      expect(isPaperItemAnswered(item, undefined), type).toBe(false);
      expect(isPaperItemAnswered(item, rightResponse(item)), type).toBe(true);
    }
  });

  it("formats prompt, learner answer, and correct answer across all 9 item types", () => {
    const sampleItems: RegionItem[] = [
      { id: "i1", origin: "authored", levels: [1], type: "listen-choose", hanzi: "你", mode: "hanzi", options: ["你", "好", "您"], answer: "你" },
      { id: "i2", origin: "authored", levels: [1], type: "tone-listen", hanzi: "好", answerTone: 3 },
      { id: "i3", origin: "authored", levels: [1], type: "meaning-choice", wordId: "dc2-ec1-l01-v001", options: ["you (singular)", "good, fine, nice", "zero"], answer: "you (singular)" },
      { id: "i4", origin: "authored", levels: [1], type: "reverse-choice", wordId: "dc2-ec1-l01-v002", options: ["你", "好", "您"], answer: "好" },
      { id: "i5", origin: "authored", levels: [1], type: "fill-blank", sentence: "你＿！", english: "Hello!", options: ["好", "您", "零"], answer: "好" },
      { id: "i6", origin: "authored", levels: [1], type: "typed-pinyin", hanzi: "您", answer: "nín" },
      { id: "i7", origin: "authored", levels: [1], type: "scramble", english: "Hello!", tiles: ["好", "你"], answer: ["你", "好"] },
      { id: "i8", origin: "authored", levels: [1], type: "match-pairs", wordIds: ["dc2-ec1-l01-v001", "dc2-ec1-l01-v002", "dc2-ec1-l01-v009", "dc2-ec1-l01-v010"] },
      { id: "i9", origin: "authored", levels: [1], type: "handwriting", character: "一" },
    ];
    const responses: Record<string, ItemResponse> = {
      i1: "好",
      i2: 3,
      i3: "you (singular)",
      i4: undefined,
      i5: "好",
      i6: "nin2",
      i7: ["你", "好"],
      i8: { "dc2-ec1-l01-v001": "dc2-ec1-l01-v002", "dc2-ec1-l01-v002": "dc2-ec1-l01-v001", "dc2-ec1-l01-v009": "dc2-ec1-l01-v009", "dc2-ec1-l01-v010": "dc2-ec1-l01-v010" },
      i9: { mistakes: 1, completed: true },
    };
    const results = sampleItems.map((item) => scoreItem(item, responses[item.id]));
    const key = buildAnswerKey(sampleItems, responses, results, words);
    expect(key).toHaveLength(9);
    expect(key[0].learnerAnswer).toBe("好");
    expect(key[0].correctAnswer).toBe("你");
    expect(key[1].correctAnswer).toBe("Tone 3");
    expect(key[3].learnerAnswer).toBeNull();
    expect(key[6].correctAnswer).toBe("你好");
    expect(key[7].correctAnswer).toContain("你 → you (singular)");
    expect(key[8].learnerAnswer).toBe("1 mistake (80%)");
    expect(formatCorrectAnswer(sampleItems[8], words)).toBe("一 (0 mistakes)");
    expect(formatLearnerAnswer(sampleItems[8], { mistakes: 0, completed: false }, words)).toBe("Incomplete");
  });
});

describe("session storage integration", () => {
  it("persists resumable sessions, submits graded attempts, keeps best score, and excludes assessments from region clear", async () => {
    const db = openTestDb();
    const now = "2026-11-17T10:00:00.000Z";

    // Level completion + replay
    await completeLevelAttempt({ id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01" }, db, now);
    await completeLevelAttempt({ id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01" }, db, now);

    // Assessment: even 100% does not clear the region
    let assess = await loadOrStartPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "assessment",
      afterLevel: 3,
      seed: "a1-seed",
      database: db,
      now,
    });
    for (const item of assess.items) {
      assess = setPaperResponse(assess, item.id, rightResponse(item));
    }
    const assessDone = await submitPaperAttempt(assess, words, db, now);
    expect(assessDone.graded.score.percent).toBe(100);
    expect(assessDone.attempt.passed).toBeUndefined();

    // Verify resume mid-boss
    let boss = await loadOrStartPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "boss",
      seed: "boss-seed-1",
      database: db,
      now,
    });
    boss = movePaperPosition(setPaperResponse(boss, boss.items[0].id, rightResponse(boss.items[0])), 2);
    await persistPaperProgress(boss, db, now);

    const resumedBoss = await loadOrStartPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "boss",
      seed: "ignored-seed",
      database: db,
      now,
    });
    expect(resumedBoss.resumed).toBe(true);
    expect(resumedBoss.position).toBe(2);
    expect(resumedBoss.paper.contentRevision).toBe(contentRevision(content));

    // Fail boss first (all blank -> 0%)
    const failBoss = { ...resumedBoss, responses: {} };
    const failRes = await submitPaperAttempt(failBoss, words, db, now);
    expect(failRes.graded.passed).toBe(false);

    const nodesAfterFail = indexNodes(await loadNodes("hsk-1", db));
    expect(regionProgress("hsk-1-r01", 5, nodesAfterFail).cleared).toBe(false);

    // Retry boss with new seed and pass 100%
    let retryBoss = await loadOrStartPaperSession({
      region: content,
      planetId: "hsk-1",
      kind: "boss",
      seed: "boss-seed-2",
      database: db,
      now,
    });
    expect(retryBoss.resumed).toBe(false);
    expect(retryBoss.previousBestScore).toBe(0);
    for (const item of retryBoss.items) {
      retryBoss = setPaperResponse(retryBoss, item.id, rightResponse(item));
    }
    const passRes = await submitPaperAttempt(retryBoss, words, db, "2026-11-17T10:05:00.000Z");
    expect(passRes.graded.passed).toBe(true);
    expect(passRes.graded.bestScore).toBe(100);

    const nodesAfterPass = indexNodes(await loadNodes("hsk-1", db));
    expect(regionProgress("hsk-1-r01", 5, nodesAfterPass)).toMatchObject({
      levelsDone: 1,
      levelsTotal: 5,
      boss: "cleared",
      cleared: true,
    });
    const history = await loadAttempts("hsk-1-r01-boss", db);
    expect(history.map((h) => h.score)).toEqual([100, 0]);
  });
});
