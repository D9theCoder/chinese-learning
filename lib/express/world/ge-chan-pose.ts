import type { Stars } from "./stars";

/**
 * Pure state and face-atlas timing for Ge-chan's 3D chibi rig.
 *
 * Keeps clip selection, star-scaled celebrations, deterministic blinking and
 * talk lip-flap testable without WebGL.
 */

export type GeChanClip = "idle" | "hop" | "cheer" | "wave" | "worried" | "talk";

export type GeChanEyes = "eye-neutral" | "eye-blink" | "eye-happy" | "eye-surprised" | "eye-worried";
export type GeChanMouth = "mouth-smile" | "mouth-open" | "mouth-o" | "mouth-worried";
export type GeChanFaceCell = GeChanEyes | GeChanMouth;

export type GeChanFace = {
  eyes: GeChanEyes;
  mouth: GeChanMouth;
};

export type GeChanExpression = {
  clip: GeChanClip;
  eyes: GeChanEyes;
  mouth: GeChanMouth;
  /** Periodic eye blinking on open-eye faces while motion is active. */
  blink?: boolean;
  /** Rhythmic mouth cycle for dialogue/tips while motion is active. */
  talk?: boolean;
};

/**
 * UV rects matching `public/world/models/ge-chan-face-atlas.json` (`uvGltf`,
 * GLTFLoader `flipY = false`). Each cell is one tile in the 4x4 atlas grid.
 */
export const GE_CHAN_ATLAS_UV: Readonly<Record<GeChanFaceCell, { u: number; v: number; w: number; h: number }>> = {
  "eye-neutral": { u: 0.0, v: 0.0, w: 0.25, h: 0.25 },
  "eye-blink": { u: 0.25, v: 0.0, w: 0.25, h: 0.25 },
  "eye-happy": { u: 0.5, v: 0.0, w: 0.25, h: 0.25 },
  "eye-surprised": { u: 0.75, v: 0.0, w: 0.25, h: 0.25 },
  "eye-worried": { u: 0.0, v: 0.25, w: 0.25, h: 0.25 },
  "mouth-smile": { u: 0.0, v: 0.5, w: 0.25, h: 0.25 },
  "mouth-open": { u: 0.25, v: 0.5, w: 0.25, h: 0.25 },
  "mouth-o": { u: 0.5, v: 0.5, w: 0.25, h: 0.25 },
  "mouth-worried": { u: 0.75, v: 0.5, w: 0.25, h: 0.25 },
};

/**
 * Level-clear celebration scaled to stars earned:
 *   - 3 stars: jubilant double-bounce V-cheer with beaming eyes and open smile.
 *   - 2 stars: warm cheerful wave with natural blinking and bright smile.
 *   - 1 star:  bashful encouraging sway with worried eyes and gentle blink.
 */
export function geChanForClear(stars: Stars): GeChanExpression {
  if (stars === 3) {
    return { clip: "cheer", eyes: "eye-happy", mouth: "mouth-open", blink: false };
  }
  if (stars === 2) {
    return { clip: "wave", eyes: "eye-neutral", mouth: "mouth-smile", blink: true };
  }
  return { clip: "worried", eyes: "eye-worried", mouth: "mouth-worried", blink: true };
}

/**
 * Practice mascot beside the question: living idle while thinking, joyful cheer
 * on a right answer, and worried flinch on a miss.
 */
export function geChanForPractice(mood: "neutral" | "cheer" | "worried"): GeChanExpression {
  if (mood === "cheer") {
    return { clip: "cheer", eyes: "eye-happy", mouth: "mouth-open", blink: false };
  }
  if (mood === "worried") {
    return { clip: "worried", eyes: "eye-worried", mouth: "mouth-worried", blink: true };
  }
  return { clip: "idle", eyes: "eye-neutral", mouth: "mouth-smile", blink: true };
}

/** Conversational talk loop for dialogue and tips. */
export function geChanForTalk(): GeChanExpression {
  return { clip: "talk", eyes: "eye-neutral", mouth: "mouth-smile", blink: true, talk: true };
}

const BLINK_PERIOD = 3.8;
const BLINK_START = 2.95;
const BLINK_DURATION = 0.14;
const DOUBLE_BLINK_START = 3.22;
const DOUBLE_BLINK_DURATION = 0.12;

const TALK_MOUTHS: readonly GeChanMouth[] = [
  "mouth-open",
  "mouth-smile",
  "mouth-o",
  "mouth-open",
  "mouth-smile",
  "mouth-o",
  "mouth-smile",
  "mouth-open",
];

/** True when an open-eye expression is inside a deterministic blink window at `time` seconds. */
export function isBlinkingAt(time: number): boolean {
  if (!Number.isFinite(time) || time <= 0) return false;
  const cycle = Math.floor(time / BLINK_PERIOD);
  const local = time - cycle * BLINK_PERIOD;
  if (local >= BLINK_START && local < BLINK_START + BLINK_DURATION) return true;
  // Occasional double-blink every third cycle keeps the idle feeling organic.
  if (cycle % 3 === 2 && local >= DOUBLE_BLINK_START && local < DOUBLE_BLINK_START + DOUBLE_BLINK_DURATION) {
    return true;
  }
  return false;
}

/**
 * Resolves the exact eye and mouth atlas cells at `time` seconds.
 * With `animated = false` (reduced motion or resting frame 0), holds the base face.
 */
export function faceAtTime(expression: GeChanExpression, time: number, animated: boolean): GeChanFace {
  if (!animated || !Number.isFinite(time) || time <= 0) {
    return { eyes: expression.eyes, mouth: expression.mouth };
  }
  const canBlink =
    expression.blink !== false &&
    expression.eyes !== "eye-happy" &&
    expression.eyes !== "eye-blink";
  const eyes: GeChanEyes = canBlink && isBlinkingAt(time) ? "eye-blink" : expression.eyes;
  let mouth: GeChanMouth = expression.mouth;
  if (expression.talk) {
    const step = Math.floor(time * 5.5) % TALK_MOUTHS.length;
    mouth = TALK_MOUTHS[step];
  }
  return { eyes, mouth };
}
