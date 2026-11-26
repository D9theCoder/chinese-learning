import { describe, expect, it } from "vitest";
import { bossPose, CARD_BURN_MS, type BossPhase, type BossPoseInput } from "@/lib/express/world/boss-pose";

describe("bossPose", () => {
  describe("rest phase (region diorama)", () => {
    it("shows the watchful fierce pose before defeat with no shield cards", () => {
      expect(
        bossPose({
          phase: "rest",
          total: 12,
          answered: 0,
          sinceAnswerMs: null,
          defeated: false,
        }),
      ).toEqual({
        face: "fierce",
        flame: 0.65,
        cards: 0,
        burning: null,
        burnProgress: 0,
        ropes: 1,
        bells: 0.2,
      });
    });

    it("shows the redeemed friendly pose with calm flame and lowered ropes after defeat", () => {
      const pose = bossPose({
        phase: "rest",
        total: 12,
        answered: 0,
        sinceAnswerMs: null,
        defeated: true,
      });
      expect(pose.face).toBe("friendly");
      expect(pose.ropes).toBe(0);
      expect(pose.cards).toBe(0);
      expect(pose.burning).toBeNull();
      expect(pose.burnProgress).toBe(0);
      expect(pose.flame).toBeGreaterThan(0);
      expect(pose.flame).toBeLessThan(0.5);
    });
  });

  describe("intro phase", () => {
    it("stands fierce with full shield cards for a fresh attempt", () => {
      const pose = bossPose({
        phase: "intro",
        total: 6,
        answered: 0,
        sinceAnswerMs: null,
        defeated: false,
      });
      expect(pose.face).toBe("fierce");
      expect(pose.cards).toBe(6);
      expect(pose.burning).toBeNull();
      expect(pose.burnProgress).toBe(0);
      expect(pose.ropes).toBe(1);
    });

    it("reflects already-answered cards when resuming an attempt, even on replay of a defeated boss", () => {
      const pose = bossPose({
        phase: "intro",
        total: 12,
        answered: 4,
        sinceAnswerMs: 50,
        defeated: true,
      });
      expect(pose.face).toBe("fierce");
      expect(pose.cards).toBe(8);
      expect(pose.burning).toBeNull();
      expect(pose.burnProgress).toBe(0);
      expect(pose.ropes).toBe(1);
    });
  });

  describe("active phase (deferred feedback)", () => {
    it("burns the latest answered card over CARD_BURN_MS and flares the flame", () => {
      const start = bossPose({
        phase: "active",
        total: 6,
        answered: 1,
        sinceAnswerMs: 0,
        defeated: false,
      });
      const mid = bossPose({
        phase: "active",
        total: 6,
        answered: 1,
        sinceAnswerMs: CARD_BURN_MS / 2,
        defeated: false,
      });
      const settled = bossPose({
        phase: "active",
        total: 6,
        answered: 1,
        sinceAnswerMs: CARD_BURN_MS,
        defeated: false,
      });

      expect(start.face).toBe("fierce");
      expect(start.cards).toBe(5);
      expect(start.burning).toBe(0);
      expect(start.burnProgress).toBe(0);
      expect(start.flame).toBe(1);
      expect(start.ropes).toBe(1);

      expect(mid.cards).toBe(5);
      expect(mid.burning).toBe(0);
      expect(mid.burnProgress).toBeCloseTo(0.5);
      expect(mid.flame).toBeLessThan(start.flame);
      expect(mid.flame).toBeGreaterThan(settled.flame);

      expect(settled.cards).toBe(5);
      expect(settled.burning).toBeNull();
      expect(settled.burnProgress).toBe(0);
      expect(settled.flame).toBeGreaterThan(0.5);
      expect(settled.flame).toBeLessThan(1);
    });

    it("produces identical output regardless of answer correctness", () => {
      // Deferred feedback: two runs at the same question index and elapsed time
      // must produce byte-for-byte identical poses regardless of how the player answered.
      const runWithCorrectAnswer: BossPoseInput = {
        phase: "active",
        total: 12,
        answered: 5,
        sinceAnswerMs: 120,
        defeated: false,
      };
      const runWithWrongAnswer: BossPoseInput = {
        phase: "active",
        total: 12,
        answered: 5,
        sinceAnswerMs: 120,
        defeated: false,
      };
      expect(bossPose(runWithCorrectAnswer)).toEqual(bossPose(runWithWrongAnswer));
      expect(bossPose(runWithCorrectAnswer).burning).toBe(4);
      expect(bossPose(runWithCorrectAnswer).cards).toBe(7);
    });

    it("never burns a card when answered is 0 or when sinceAnswerMs is null/settled", () => {
      const zero = bossPose({
        phase: "active",
        total: 6,
        answered: 0,
        sinceAnswerMs: 10,
        defeated: false,
      });
      expect(zero.cards).toBe(6);
      expect(zero.burning).toBeNull();
      expect(zero.burnProgress).toBe(0);

      const reducedMotion = bossPose({
        phase: "active",
        total: 6,
        answered: 3,
        sinceAnswerMs: null,
        defeated: false,
      });
      expect(reducedMotion.cards).toBe(3);
      expect(reducedMotion.burning).toBeNull();
      expect(reducedMotion.burnProgress).toBe(0);
    });

    it("keeps fighting fiercely when replaying an already-defeated boss", () => {
      const replay = bossPose({
        phase: "active",
        total: 12,
        answered: 12,
        sinceAnswerMs: 100,
        defeated: true,
      });
      expect(replay.face).toBe("fierce");
      expect(replay.cards).toBe(0);
      expect(replay.burning).toBe(11);
      expect(replay.ropes).toBe(1);
    });
  });

  describe("pass and fail endings", () => {
    it("redeems the boss on pass: friendly face, calm flame, lowered ropes, chiming bells, no cards", () => {
      const pose = bossPose({
        phase: "pass",
        total: 12,
        answered: 12,
        sinceAnswerMs: 50,
        defeated: false,
      });
      expect(pose).toEqual({
        face: "friendly",
        flame: 0.35,
        cards: 0,
        burning: null,
        burnProgress: 0,
        ropes: 0,
        bells: 1,
      });
    });

    it("flares the flame and restores every shield card on fail", () => {
      const pose = bossPose({
        phase: "fail",
        total: 12,
        answered: 12,
        sinceAnswerMs: 50,
        defeated: false,
      });
      expect(pose.face).toBe("fierce");
      expect(pose.flame).toBe(1);
      expect(pose.cards).toBe(12);
      expect(pose.burning).toBeNull();
      expect(pose.burnProgress).toBe(0);
      expect(pose.ropes).toBe(1);
    });
  });

  describe("bounds and edge cases", () => {
    it("clamps out-of-range counts and non-finite inputs safely across every phase", () => {
      const phases: BossPhase[] = ["rest", "intro", "active", "pass", "fail"];
      for (const phase of phases) {
        for (const input of [
          { phase, total: -5, answered: 3, sinceAnswerMs: -10, defeated: false },
          { phase, total: 6, answered: 99, sinceAnswerMs: Number.NaN, defeated: false },
          { phase, total: Number.POSITIVE_INFINITY, answered: 2, sinceAnswerMs: Number.POSITIVE_INFINITY, defeated: true },
          { phase, total: 6.9, answered: 2.7, sinceAnswerMs: 100, defeated: false },
        ]) {
          const pose = bossPose(input);
          expect(pose.flame).toBeGreaterThanOrEqual(0);
          expect(pose.flame).toBeLessThanOrEqual(1);
          expect(pose.burnProgress).toBeGreaterThanOrEqual(0);
          expect(pose.burnProgress).toBeLessThanOrEqual(1);
          expect(pose.ropes).toBeGreaterThanOrEqual(0);
          expect(pose.ropes).toBeLessThanOrEqual(1);
          expect(pose.bells).toBeGreaterThanOrEqual(0);
          expect(pose.bells).toBeLessThanOrEqual(1);
          expect(pose.cards).toBeGreaterThanOrEqual(0);
          expect(Number.isInteger(pose.cards)).toBe(true);
          if (pose.burning !== null) {
            expect(Number.isInteger(pose.burning)).toBe(true);
            expect(pose.burning).toBeGreaterThanOrEqual(0);
          }
        }
      }
    });
  });
});
