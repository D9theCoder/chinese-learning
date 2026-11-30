/**
 * Pure pose computation for the boss on a duel or boss screen and its talisman
 * shield ring. The painted boss shows `face`; `flame`, `ropes` and `bells`
 * posed the retired 3D Gate Lantern, and nothing draws them now.
 *
 * Deferred-feedback invariant: this module never receives whether an answer
 * was right or wrong, so active-paper poses are structurally identical for
 * correct and incorrect answers. Callers should pass `answered` as the
 * monotonic high-water count of questions left forward (`cracked` in
 * `PaperPlayer`) so editing an answer or revisiting an earlier question never
 * burns extra cards or retriggers the flame flare.
 */

/** Duration in milliseconds for a single talisman shield card to burn away. */
export const CARD_BURN_MS = 380;

const REST_FLAME = 0.65;
const REDEEMED_FLAME = 0.35;
const INTRO_FLAME = 0.7;
const ACTIVE_FLAME = 0.72;

export type BossPhase = "intro" | "active" | "pass" | "fail" | "rest";

export type BossFace = "fierce" | "friendly";

export type BossPoseInput = {
  phase: BossPhase;
  /** Total questions in the paper (0 on the diorama). */
  total: number;
  /** Monotonic count of questions left forward (`0..total`). */
  answered: number;
  /**
   * Milliseconds elapsed since the latest question was left forward.
   * Omit or pass `null` (or `>= CARD_BURN_MS`) for a settled pose (e.g.
   * non-active phases, resumed sessions, or reduced motion).
   */
  sinceAnswerMs?: number | null;
  /** Whether this region's boss has already been defeated (used for `"rest"`). */
  defeated: boolean;
};

export type BossPose = {
  /** Which face mesh is visible: `face_fierce` or `face_friendly`. */
  face: BossFace;
  /** Inner flame intensity, `0` (out) to `1` (peak flare). */
  flame: number;
  /** Number of unburned talisman shield cards still standing (`0..total`). */
  cards: number;
  /** 0-based index of the card currently burning away, or `null` when settled. */
  burning: number | null;
  /** Burn progress of `burning` from `0` (just ignited) to `1` (gone); `0` when none is burning. */
  burnProgress: number;
  /** Side rope posture: `0` lowered/welcoming, `1` raised/guarding. */
  ropes: number;
  /** Hanging bell sway intensity: `0` still, `1` joyful chime on pass. */
  bells: number;
};

function clampCount(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.floor(value)));
}

/** Computes the deterministic visual pose of the boss for a given phase and timing. */
export function bossPose(input: BossPoseInput): BossPose {
  const total = Number.isFinite(input.total) ? Math.max(0, Math.floor(input.total)) : 0;
  const answered = clampCount(input.answered, total);
  const remaining = total - answered;

  switch (input.phase) {
    case "rest":
      if (input.defeated) {
        return {
          face: "friendly",
          flame: REDEEMED_FLAME,
          cards: 0,
          burning: null,
          burnProgress: 0,
          ropes: 0,
          bells: 0.15,
        };
      }
      return {
        face: "fierce",
        flame: REST_FLAME,
        cards: 0,
        burning: null,
        burnProgress: 0,
        ropes: 1,
        bells: 0.2,
      };

    case "intro":
      return {
        face: "fierce",
        flame: INTRO_FLAME,
        cards: remaining,
        burning: null,
        burnProgress: 0,
        ropes: 1,
        bells: 0.25,
      };

    case "active": {
      const since = input.sinceAnswerMs;
      const isBurning =
        answered > 0 &&
        typeof since === "number" &&
        Number.isFinite(since) &&
        since >= 0 &&
        since < CARD_BURN_MS;

      if (isBurning) {
        const burnProgress = since / CARD_BURN_MS;
        const flame = ACTIVE_FLAME + (1 - ACTIVE_FLAME) * (1 - burnProgress);
        return {
          face: "fierce",
          flame,
          cards: remaining,
          burning: answered - 1,
          burnProgress,
          ropes: 1,
          bells: 0.55,
        };
      }

      return {
        face: "fierce",
        flame: ACTIVE_FLAME,
        cards: remaining,
        burning: null,
        burnProgress: 0,
        ropes: 1,
        bells: 0.25,
      };
    }

    case "pass":
      return {
        face: "friendly",
        flame: REDEEMED_FLAME,
        cards: 0,
        burning: null,
        burnProgress: 0,
        ropes: 0,
        bells: 1,
      };

    case "fail":
      return {
        face: "fierce",
        flame: 1,
        cards: total,
        burning: null,
        burnProgress: 0,
        ropes: 1,
        bells: 0.45,
      };
  }
}
