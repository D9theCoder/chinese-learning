import { readdirSync, readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bossPose, CARD_BURN_MS } from "@/lib/express/world/boss-pose";
import type { RegionContent, RegionItem } from "@/lib/express/world/items";
import { isListeningItem } from "@/lib/express/world/items";
import { assessmentPaper, bossPaper, contentRevision, resolvePaper } from "@/lib/express/world/papers";
import { generatePinyinChoices, isForbiddenPinyinOption } from "@/lib/express/world/pinyin-choice";
import { assessmentLevels, buildPlanets, regionNodes } from "@/lib/express/world/planets";
import { markLevelDone, recordAttempt, regionProgress } from "@/lib/express/world/progress";
import { insideOutline, provinceMap, PLAQUE_ROOM } from "@/lib/express/world/province-map";
import { ASSESSMENT_PAPER_SIZE, BOSS_MIN_HANDWRITING, BOSS_MIN_LISTENING, BOSS_PAPER_SIZE, BOSS_PASS_MARK } from "@/lib/express/world/rules";
import { handwritingUnits, passesBoss, percentOf, scoreItem, type ItemResponse } from "@/lib/express/world/scoring";
import {
  advanceLevelSession, createLevelSession, createPaperSession, goToLevelStep, isPaperItemAnswered, nextPaperSeed, retryPaperSession,
} from "@/lib/express/world/session";
import { bestStars, starsForMisses, starsOf, type Stars } from "@/lib/express/world/stars";
import { desktopTrail, pendingStep, phoneTrail } from "@/lib/express/world/trail";
import type { WorldNodeRecord } from "@/lib/storage/db.client";

const folder = "content/express/hsk-1";
const regions = readdirSync(folder).filter((file) => /^r\d+\.json$/.test(file))
  .map((file) => JSON.parse(readFileSync(`${folder}/${file}`, "utf8")) as RegionContent);
const pool = regions.flatMap((region) => region.pool);
const region = fc.constantFrom(...regions);

const partner = (item: Extract<RegionItem, { type: "match-pairs" }>) => Object.fromEntries(item.wordIds.map((id) => [id, id]));
function rightAnswer(item: RegionItem): ItemResponse {
  switch (item.type) {
    case "tone-listen": return item.answerTone;
    case "match-pairs": return partner(item);
    case "handwriting": return { mistakes: 0, completed: true };
    default: return item.answer;
  }
}

describe("scores", () => {
  it("round half up, never above the points earned's own share, for every mark out of 400", () => {
    for (let possible = 1; possible <= 400; possible++) {
      let last = 0;
      for (let earned = 0; earned <= possible; earned++) {
        const percent = percentOf(earned, possible);
        if (percent < last || percent > 100 || Math.abs(percent - (100 * earned) / possible) > 0.5) throw new Error(`${earned}/${possible}: ${percent}`);
        last = percent;
      }
      expect([percentOf(0, possible), percentOf(possible, possible)]).toEqual([0, 100]);
    }
  });

  it("shows 100% on a real paper only when every point was earned", () => {
    for (const size of [BOSS_PAPER_SIZE, ASSESSMENT_PAPER_SIZE])
      for (let earned = 0; earned < size * 10; earned++) if (percentOf(earned, size * 10) === 100) throw new Error(`${earned} of ${size * 10}`);
  });

  it("passes the boss at the mark and not one point below", () => {
    for (let percent = 0; percent <= 100; percent++) expect(passesBoss(percent)).toBe(percent >= BOSS_PASS_MARK);
  });

  it("gives less for each stroke mistake and nothing for nonsense", async () => {
    await fc.assert(fc.property(fc.double(), fc.double(), (a, b) => {
      const [fewer, more] = [Math.min(a, b), Math.max(a, b)];
      if (fewer >= 0) expect(handwritingUnits(fewer)).toBeGreaterThanOrEqual(handwritingUnits(more));
      else expect(handwritingUnits(fewer)).toBe(0);
    }));
  });

  it("accepts the right answer of every authored item, counts it as answered, and pays nothing for junk", async () => {
    for (const item of pool) {
      expect([item.id, scoreItem(item, rightAnswer(item)).correct, isPaperItemAnswered(item, rightAnswer(item))]).toEqual([item.id, true, true]);
      for (const blank of [null, undefined, "", " ", 0, [], {}]) expect(scoreItem(item, blank as ItemResponse).earnedUnits).toBe(0);
    }
    await fc.assert(fc.property(fc.constantFrom(...pool), fc.anything(), (item, response) => {
      const result = scoreItem(item, response as ItemResponse);
      expect(result.earnedUnits).toBeGreaterThanOrEqual(0);
      expect(result.earnedUnits).toBeLessThanOrEqual(result.maxUnits);
      expect(result.correct).toBe(result.earnedUnits === result.maxUnits);
    }), { numRuns: 2000 });
  });
});

describe("papers", () => {
  it("keep their size, their minimums and no repeats in every region, whatever the seed", async () => {
    await fc.assert(fc.property(region, fc.string(), (content, seed) => {
      const byId = new Map(content.pool.map((item) => [item.id, item]));
      const boss = bossPaper(content, seed);
      const items = boss.itemIds.map((id) => byId.get(id)!);
      expect(new Set(boss.itemIds).size).toBe(BOSS_PAPER_SIZE);
      expect(items.filter(({ type }) => type === "handwriting").length).toBeGreaterThanOrEqual(BOSS_MIN_HANDWRITING);
      expect(items.filter(isListeningItem).length).toBeGreaterThanOrEqual(BOSS_MIN_LISTENING);
      expect(bossPaper(content, seed)).toEqual(boss);
      expect(resolvePaper(content, boss)).toEqual(items);
      for (let after = 3; after <= content.levels.length; after += 3) {
        const paper = assessmentPaper(content, after, seed);
        expect(new Set(paper.itemIds).size).toBe(ASSESSMENT_PAPER_SIZE);
        const levels = assessmentLevels(after);
        for (const id of paper.itemIds) expect(byId.get(id)!.levels.some((level) => levels.includes(level))).toBe(true);
      }
    }), { numRuns: 300 });
  });

  it("are refused after any change to the questions", async () => {
    await fc.assert(fc.property(region, fc.nat(), fc.string(), (content, at, seed) => {
      const paper = bossPaper(content, seed);
      const pool = content.pool.filter((_, index) => index !== at % content.pool.length);
      const changed = { ...content, pool } as RegionContent;
      expect(contentRevision(changed)).not.toBe(contentRevision(content));
      expect(resolvePaper(changed, paper)).toBeNull();
    }));
  });

  it("resume where they were left, inside the paper, and retry with new questions", async () => {
    await fc.assert(fc.property(region, fc.string({ minLength: 1 }), fc.oneof(fc.integer(), fc.double()), (content, seed, position) => {
      const fresh = createPaperSession({ region: content, planetId: "hsk-1", kind: "boss", seed });
      const saved = { id: "s", updatedAt: "", nodeId: fresh.nodeId, paper: fresh.paper, responses: {}, position, startedAt: fresh.startedAt };
      const resumed = createPaperSession({ region: content, planetId: "hsk-1", kind: "boss", seed: "other", savedSession: saved as never });
      expect(resumed.paper).toEqual(fresh.paper);
      expect(resumed.items[resumed.position]).toBeDefined();
      expect(resumed.items.some(({ type }) => type === "pinyin-choice")).toBe(false);
      expect(retryPaperSession({ region: content, previous: resumed, newSeed: seed }).paper.seed).not.toBe(seed);
      expect(nextPaperSeed(seed, seed)).not.toBe(seed);
    }));
  });
});

describe("progress", () => {
  const now = "2026-01-01T00:00:00.000Z";
  const levelNode = { id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01" };
  const stars = fc.constantFrom<Stars>(1, 2, 3);

  it("never loses a star, a score or a finished level by playing again", async () => {
    await fc.assert(fc.property(fc.array(stars, { minLength: 1 }), fc.array(fc.integer({ min: 0, max: 100 }), { minLength: 1 }), (runs, scores) => {
      let level: WorldNodeRecord | undefined;
      for (const earned of runs) level = markLevelDone(level, levelNode, now, earned);
      expect([level!.done, starsOf(level), level!.attempts]).toEqual([true, Math.max(...runs), runs.length]);
      let boss: WorldNodeRecord | undefined;
      for (const score of scores) boss = recordAttempt(boss, { nodeId: "b", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "boss", score, finishedAt: now });
      expect([boss!.bestScore, boss!.attempts]).toEqual([Math.max(...scores), scores.length]);
      expect(bestStars(undefined, 1)).toBe(1);
    }));
  });

  it("gives stars that only fall with misses", () => {
    expect(Array.from({ length: 6 }, (_, misses) => starsForMisses(misses))).toEqual([3, 2, 1, 1, 1, 1]);
  });

  it("clears a region by its boss alone, and points at the first level left", async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 30 }), fc.array(fc.boolean(), { minLength: 30, maxLength: 30 }), fc.option(fc.integer({ min: 0, max: 100 })), (count, coins, best) => {
      const rows = new Map<string, WorldNodeRecord>();
      const nodes = regionNodes("hsk-1-r01", count);
      for (const node of nodes) {
        if (node.kind === "level" && coins[node.index - 1]) rows.set(node.id, markLevelDone(undefined, { ...levelNode, id: node.id }, now));
        if (node.kind === "assessment") rows.set(node.id, { id: node.id, planetId: "hsk-1", regionId: "hsk-1-r01", kind: "assessment", bestScore: 100, attempts: 1, updatedAt: now });
        if (node.kind === "boss" && best !== null) rows.set(node.id, { id: node.id, planetId: "hsk-1", regionId: "hsk-1-r01", kind: "boss", bestScore: best, attempts: 1, updatedAt: now });
      }
      const progress = regionProgress("hsk-1-r01", count, rows);
      expect(progress.cleared).toBe(best !== null && best >= BOSS_PASS_MARK);
      expect(progress.levelsTotal).toBe(count);
      expect(nodes.filter(({ kind }) => kind === "assessment").length).toBe(Math.floor(count / 3));
      const left = nodes.find((node) => node.kind === "level" && !rows.has(node.id));
      expect(pendingStep(progress)).toEqual(left?.kind === "level" ? { kind: "level", index: left.index } : { kind: "boss" });
    }));
  });

  it("numbers a planet's regions 1, 2, 3… across its books, in lesson order", async () => {
    const book = fc.uniqueArray(fc.integer({ min: 1, max: 99 }), { maxLength: 20 });
    await fc.assert(fc.property(fc.array(book, { maxLength: 3 }), (lessons) => {
      const books = lessons.map((numbers, index) => ({ id: `b${index}`, chapters: numbers.map((lessonNumber) => ({ lessonNumber, lessonId: `b${index}-${lessonNumber}` })) }));
      const [planet] = buildPlanets([{ id: "hsk-1", hskLevel: 1, title: { en: "", zh: "" }, status: "published", bookIds: books.map(({ id }) => id), artId: "x" } as never], books as never);
      expect(planet.regions.map(({ order }) => order)).toEqual(lessons.flat().map((_, index) => index + 1));
      expect(planet.regions.map(({ lessonId }) => lessonId)).toEqual(lessons.flatMap((numbers, index) => [...numbers].sort((a, b) => a - b).map((lesson) => `b${index}-${lesson}`)));
    }));
  });
});

describe("a level", () => {
  it("stays on a real step through any jumps, and finishes only from the last one", async () => {
    await fc.assert(fc.property(region, fc.oneof(fc.integer(), fc.double()), fc.array(fc.option(fc.oneof(fc.integer({ min: -5, max: 40 }), fc.double()))), (content, start, moves) => {
      let session = createLevelSession({ region: content, planetId: "hsk-1", levelIndex: 1, initialStepIndex: start, initialMisses: 2 });
      expect(session.priorMisses).toBe(session.stepIndex > 0 ? 2 : 0);
      for (const move of moves) {
        const last = session.stepIndex === session.steps.length - 1;
        if (move === null) {
          const next = advanceLevelSession(session);
          expect(next.finished).toBe(last);
          session = next.session;
        } else session = goToLevelStep(session, move);
        expect(session.steps[session.stepIndex]).toBeDefined();
        expect(session.visitedIndices).toContain(session.stepIndex);
        expect(new Set(session.visitedIndices).size).toBe(session.visitedIndices.length);
      }
    }));
  });
});

describe("pinyin choices", () => {
  it("offer the answer and three wrong readings for every authored word", () => {
    const words = pool.filter((item) => item.type === "pinyin-choice" || item.type === "typed-pinyin");
    expect(words.length).toBeGreaterThan(20);
    for (const item of words) {
      const options = generatePinyinChoices(item);
      expect([item.id, options.length, new Set(options).size]).toEqual([item.id, 4, 4]);
      expect(options).toContain(item.answer);
      expect(options.filter((option) => option !== item.answer && isForbiddenPinyinOption(item, option))).toEqual([]);
    }
  });
});

describe("the boss's shield", () => {
  it("has one card for each question left, for any numbers at all", async () => {
    const number = fc.oneof(fc.integer({ min: -3, max: 40 }), fc.double());
    await fc.assert(fc.property(fc.constantFrom("intro", "active", "pass", "fail", "rest"), number, number, fc.option(fc.oneof(fc.integer({ min: -10, max: 800 }), fc.double())), fc.boolean(), (phase, total, answered, since, defeated) => {
      const pose = bossPose({ phase: phase as never, total, answered, sinceAnswerMs: since, defeated });
      for (const value of [pose.flame, pose.burnProgress, pose.ropes, pose.bells]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
      expect(Number.isInteger(pose.cards) && pose.cards >= 0).toBe(true);
      if (Number.isInteger(total) && Number.isInteger(answered) && total >= 0 && answered >= 0 && answered <= total && phase === "active") {
        // `+ 0`: the double generator also makes -0, which is the same count.
        expect(pose.cards).toBe(total - answered + 0);
        expect(pose.burning === null).toBe(!(answered > 0 && since !== null && since >= 0 && since < CARD_BURN_MS));
      }
    }), { numRuns: 3000 });
  });
});

describe("maps and trails", () => {
  it("climb: every stop is on the page and above the one before", () => {
    for (const layout of [phoneTrail, desktopTrail])
      for (let count = 0; count <= 40; count++) {
        const { height, points } = layout(count);
        expect(points.length).toBe(count + 1);
        points.forEach((point, index) => {
          expect(point.x > 0 && point.x < 100 && point.y > 0 && point.y < height).toBe(true);
          if (index) expect(point.y).toBeLessThan(points[index - 1].y);
        });
      }
  });

  it("stand every capital in its own province, with names apart and on screen, at any width", async () => {
    const wide = (desktop: boolean) => fc.record({ desktop: fc.constant(desktop), width: fc.integer(desktop ? { min: 760, max: 2400 } : { min: 320, max: 1040 }), height: desktop ? fc.constantFrom(600, 743, 900) : fc.constant(undefined), count: fc.integer({ min: 1, max: 20 }), seed: fc.constantFrom("hsk-1", "hsk-2", "hsk-3", "hsk-4", "hsk-5") });
    await fc.assert(fc.property(fc.oneof(wide(false), wide(true)), (asked) => {
      const map = provinceMap(asked);
      const px = map.capitals.map((point) => ({ x: (point.x / 100) * asked.width, y: point.y }));
      px.forEach((capital, index) => {
        expect(Number.isFinite(capital.x + capital.y)).toBe(true);
        expect(insideOutline(map.capitals[index], map.provinces[index])).toBe(true);
      });
      if (!asked.desktop && asked.width < 3 * PLAQUE_ROOM + 125) return;
      const plaques = px.map(({ x, y }) => ({ left: x - 64, right: x + 64, top: y + 22, bottom: y + 76 }));
      plaques.forEach((a, index) => {
        expect(a.left).toBeGreaterThanOrEqual(0);
        expect(a.right).toBeLessThanOrEqual(asked.width);
        for (const b of plaques.slice(index + 1)) expect(a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top).toBe(false);
      });
    }), { numRuns: 400 });
  }, 60_000);
});
