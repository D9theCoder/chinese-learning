import rules from "./rules.json";

/** Boss pass mark, in percent of points (G5). The one place it is defined. */
export const BOSS_PASS_MARK: number = rules.bossPassMark;
/** Items in one boss paper, drawn from the region's pool. */
export const BOSS_PAPER_SIZE: number = rules.bossPaperSize;
/** Items in one assessment paper, drawn from the three preceding levels. */
export const ASSESSMENT_PAPER_SIZE: number = rules.assessmentPaperSize;
export const BOSS_MIN_HANDWRITING: number = rules.bossMinHandwriting;
export const BOSS_MIN_LISTENING: number = rules.bossMinListening;
/** Scores are summed in tenths of a point so no float error can move a result across the pass mark. */
export const UNITS_PER_POINT = 10;
/** Handwriting points in tenths, by stroke mistakes (G8): 0 → 1.0, 1 → 0.8, 2 → 0.7, 3 → 0.6, 4 or more → 0. */
export const HANDWRITING_UNITS: Readonly<Record<string, number>> = rules.handwritingTenths;
