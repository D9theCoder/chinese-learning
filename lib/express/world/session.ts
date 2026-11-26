import type { WorldNodeRecord, WorldSession } from "@/lib/storage/db.client";
import type { RegionContent, RegionItem, RegionStep } from "./items";
import { assessmentPaper, bossPaper, contentRevision, resolvePaper, type Paper } from "./papers";
import { assessmentNodeId, bossNodeId, levelNodeId } from "./planets";
import {
  handwritingMultiplier,
  passesBoss,
  scoreItem,
  scorePaper,
  type HandwritingResponse,
  type ItemResponse,
  type ItemResult,
  type PaperScore,
} from "./scoring";
import type { RegionWord } from "./types";

export type LevelPracticeRecord = {
  response: ItemResponse;
  result: ItemResult;
};

export type LevelSession = {
  kind: "level";
  nodeId: string;
  planetId: string;
  regionId: string;
  levelIndex: number;
  title: string;
  minutes: number;
  contentRevision: string;
  steps: readonly RegionStep[];
  poolById: ReadonlyMap<string, RegionItem>;
  stepIndex: number;
  visitedIndices: number[];
  practiceResults: Record<string, LevelPracticeRecord>;
  previouslyDone: boolean;
  /** Misses from before this page loaded (a resumed run); they still count for the stars. */
  priorMisses: number;
  completed: boolean;
};

function clampIndex(value: number, length: number): number {
  if (length <= 0) return 0;
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(Math.floor(value), length - 1));
}

export function createLevelSession(params: {
  region: RegionContent;
  planetId: string;
  levelIndex: number;
  existingNode?: WorldNodeRecord;
  initialStepIndex?: number;
  initialMisses?: number;
}): LevelSession {
  const { region, planetId, levelIndex, existingNode, initialStepIndex = 0, initialMisses = 0 } = params;
  const level = region.levels.find((entry) => entry.index === levelIndex);
  if (!level) {
    throw new Error(`Region ${region.id} has no level ${levelIndex}`);
  }
  const steps = level.steps;
  const stepIndex = clampIndex(initialStepIndex, steps.length);
  const visitedIndices = Array.from({ length: stepIndex + 1 }, (_, i) => i);
  return {
    kind: "level",
    nodeId: levelNodeId(region.id, levelIndex),
    planetId,
    regionId: region.id,
    levelIndex,
    title: level.title,
    minutes: level.minutes,
    contentRevision: contentRevision(region),
    steps,
    poolById: new Map(region.pool.map((item) => [item.id, item])),
    stepIndex,
    visitedIndices,
    practiceResults: {},
    previouslyDone: existingNode?.done === true,
    priorMisses: stepIndex > 0 ? initialMisses : 0,
    completed: false,
  };
}

export function goToLevelStep(session: LevelSession, nextIndex: number): LevelSession {
  const clamped = clampIndex(nextIndex, session.steps.length);
  const visited = session.visitedIndices.includes(clamped)
    ? session.visitedIndices
    : [...session.visitedIndices, clamped];
  return {
    ...session,
    stepIndex: clamped,
    visitedIndices: visited,
    completed: false,
  };
}

export function recordLevelPractice(
  session: LevelSession,
  stepId: string,
  item: RegionItem,
  response: ItemResponse,
): { session: LevelSession; result: ItemResult } {
  const result = scoreItem(item, response);
  return {
    session: {
      ...session,
      practiceResults: {
        ...session.practiceResults,
        [stepId]: { response, result },
      },
    },
    result,
  };
}

export function isLastLevelStep(session: LevelSession): boolean {
  return session.steps.length > 0 && session.stepIndex >= session.steps.length - 1;
}

export function finishLevelSession(session: LevelSession): LevelSession {
  return {
    ...session,
    completed: true,
    visitedIndices: session.visitedIndices.includes(session.stepIndex)
      ? session.visitedIndices
      : [...session.visitedIndices, session.stepIndex],
  };
}

export function advanceLevelSession(session: LevelSession): { session: LevelSession; finished: boolean } {
  if (isLastLevelStep(session)) {
    return { session: finishLevelSession(session), finished: true };
  }
  return { session: goToLevelStep(session, session.stepIndex + 1), finished: false };
}

export function restartLevelSession(session: LevelSession): LevelSession {
  return {
    ...session,
    stepIndex: 0,
    visitedIndices: [0],
    practiceResults: {},
    priorMisses: 0,
    completed: false,
  };
}

export type PaperSession = {
  kind: "assessment" | "boss";
  nodeId: string;
  planetId: string;
  regionId: string;
  afterLevel?: number;
  paper: Paper;
  items: readonly RegionItem[];
  responses: Record<string, ItemResponse>;
  position: number;
  startedAt: string;
  previousBestScore: number | null;
  previousAttempts: number;
  resumed: boolean;
  resetDueToContentChange: boolean;
};

function resolveItemsForPaperKind(items: readonly RegionItem[], kind: PaperSession["kind"]): RegionItem[] {
  if (kind !== "boss") return [...items];
  // Boss fights test typed pinyin recall even for pooled pinyin-choice items.
  return items.map((item) =>
    item.type === "pinyin-choice"
      ? {
          id: item.id,
          origin: item.origin,
          type: "typed-pinyin",
          levels: item.levels,
          hanzi: item.hanzi,
          answer: item.answer,
        }
      : item,
  );
}

export function createPaperSession(params: {
  region: RegionContent;
  planetId: string;
  kind: "assessment" | "boss";
  afterLevel?: number;
  seed: string;
  existingNode?: WorldNodeRecord;
  savedSession?: WorldSession;
  now?: string;
}): PaperSession {
  const {
    region,
    planetId,
    kind,
    afterLevel = 3,
    seed,
    existingNode,
    savedSession,
    now = new Date().toISOString(),
  } = params;
  const nodeId =
    kind === "boss"
      ? bossNodeId(region.id)
      : assessmentNodeId(region.id, Math.ceil(afterLevel / 3));
  const previousBestScore = existingNode?.attempts ? (existingNode.bestScore ?? 0) : null;
  const previousAttempts = existingNode?.attempts ?? 0;

  let resetDueToContentChange = false;
  if (savedSession && savedSession.nodeId === nodeId && savedSession.paper.kind === kind) {
    const resolved = resolvePaper(region, savedSession.paper);
    if (resolved) {
      return {
        kind,
        nodeId,
        planetId,
        regionId: region.id,
        afterLevel: kind === "assessment" ? afterLevel : undefined,
        paper: savedSession.paper,
        items: resolveItemsForPaperKind(resolved, kind),
        responses: { ...savedSession.responses },
        position: clampIndex(savedSession.position, resolved.length),
        startedAt: savedSession.startedAt,
        previousBestScore,
        previousAttempts,
        resumed: true,
        resetDueToContentChange: false,
      };
    }
    resetDueToContentChange = true;
  }

  const paper = kind === "boss" ? bossPaper(region, seed) : assessmentPaper(region, afterLevel, seed);
  const items = resolvePaper(region, paper);
  if (!items) {
    throw new Error(`Could not resolve freshly drawn paper for ${nodeId}`);
  }
  return {
    kind,
    nodeId,
    planetId,
    regionId: region.id,
    afterLevel: kind === "assessment" ? afterLevel : undefined,
    paper,
    items: resolveItemsForPaperKind(items, kind),
    responses: {},
    position: 0,
    startedAt: now,
    previousBestScore,
    previousAttempts,
    resumed: false,
    resetDueToContentChange,
  };
}

export function toWorldSessionRecord(session: PaperSession): Omit<WorldSession, "id" | "updatedAt"> {
  return {
    nodeId: session.nodeId,
    paper: session.paper,
    responses: { ...session.responses },
    position: session.position,
    startedAt: session.startedAt,
  };
}

export function setPaperResponse(
  session: PaperSession,
  itemId: string,
  response: ItemResponse,
): PaperSession {
  return {
    ...session,
    responses: {
      ...session.responses,
      [itemId]: response,
    },
  };
}

export function movePaperPosition(session: PaperSession, nextPosition: number): PaperSession {
  return {
    ...session,
    position: clampIndex(nextPosition, session.items.length),
  };
}

function isHandwritingResponse(value: unknown): value is HandwritingResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as HandwritingResponse).mistakes === "number" &&
    typeof (value as HandwritingResponse).completed === "boolean"
  );
}

export function isPaperItemAnswered(item: RegionItem, response: ItemResponse): boolean {
  switch (item.type) {
    case "listen-choose":
    case "meaning-choice":
    case "reverse-choice":
    case "fill-blank":
    case "pinyin-choice":
      return typeof response === "string" && response.length > 0;
    case "tone-listen":
      return typeof response === "number" && response >= 1 && response <= 5;
    case "typed-pinyin":
      return typeof response === "string" && response.trim().length > 0;
    case "scramble":
      return Array.isArray(response) && response.length === item.tiles.length;
    case "match-pairs":
      return (
        typeof response === "object" &&
        response !== null &&
        !Array.isArray(response) &&
        Object.keys(response).length === item.wordIds.length
      );
    case "handwriting":
      return isHandwritingResponse(response) && response.completed;
  }
}

export function nextPaperSeed(previousSeed: string, salt?: string): string {
  const randomPart = salt ?? (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
  if (randomPart !== previousSeed) return randomPart;
  return `${randomPart}-retry`;
}

export function retryPaperSession(params: {
  region: RegionContent;
  previous: PaperSession;
  newSeed?: string;
  latestBestScore?: number | null;
  now?: string;
}): PaperSession {
  const seed = params.newSeed && params.newSeed !== params.previous.paper.seed
    ? params.newSeed
    : nextPaperSeed(params.previous.paper.seed, params.newSeed);
  const paper =
    params.previous.kind === "boss"
      ? bossPaper(params.region, seed)
      : assessmentPaper(params.region, params.previous.afterLevel ?? 3, seed);
  const items = resolvePaper(params.region, paper);
  if (!items) {
    throw new Error(`Could not resolve retry paper for ${params.previous.nodeId}`);
  }
  return {
    kind: params.previous.kind,
    nodeId: params.previous.nodeId,
    planetId: params.previous.planetId,
    regionId: params.previous.regionId,
    afterLevel: params.previous.afterLevel,
    paper,
    items: resolveItemsForPaperKind(items, params.previous.kind),
    responses: {},
    position: 0,
    startedAt: params.now ?? new Date().toISOString(),
    previousBestScore: params.latestBestScore ?? params.previous.previousBestScore,
    previousAttempts: params.previous.previousAttempts,
    resumed: false,
    resetDueToContentChange: false,
  };
}

export type AnswerKeyEntry = {
  itemId: string;
  item: RegionItem;
  result: ItemResult;
  response: ItemResponse;
  promptSummary: string;
  learnerAnswer: string | null;
  correctAnswer: string;
};

export type GradedPaper = {
  kind: "assessment" | "boss";
  nodeId: string;
  planetId: string;
  regionId: string;
  paper: Paper;
  responses: Record<string, ItemResponse>;
  results: ItemResult[];
  score: PaperScore;
  passed?: boolean;
  bestScore: number;
  answerKey: AnswerKeyEntry[];
};

function toneLabel(tone: number): string {
  return tone === 5 ? "Neutral tone" : `Tone ${tone}`;
}

function wordLabel(words: Readonly<Record<string, RegionWord>>, wordId: string): string {
  const word = words[wordId];
  return word?.hanzi ?? wordId;
}

function wordMeaning(words: Readonly<Record<string, RegionWord>>, wordId: string): string {
  const word = words[wordId];
  return word?.meaning ?? wordId;
}

export function formatItemPrompt(
  item: RegionItem,
  words: Readonly<Record<string, RegionWord>>,
): string {
  switch (item.type) {
    case "listen-choose":
    case "tone-listen":
    case "pinyin-choice":
    case "typed-pinyin":
      return item.hanzi;
    case "meaning-choice":
      return wordLabel(words, item.wordId);
    case "reverse-choice":
      return wordMeaning(words, item.wordId);
    case "fill-blank":
      return item.sentence;
    case "scramble":
      return item.english;
    case "match-pairs":
      return item.wordIds.map((id) => wordLabel(words, id)).join(" · ");
    case "handwriting":
      return item.character;
  }
}

export function formatCorrectAnswer(
  item: RegionItem,
  words: Readonly<Record<string, RegionWord>>,
): string {
  switch (item.type) {
    case "listen-choose":
    case "meaning-choice":
    case "reverse-choice":
    case "fill-blank":
    case "pinyin-choice":
    case "typed-pinyin":
      return item.answer;
    case "tone-listen":
      return toneLabel(item.answerTone);
    case "scramble":
      return item.answer.join("");
    case "match-pairs":
      return item.wordIds
        .map((id) => `${wordLabel(words, id)} → ${wordMeaning(words, id)}`)
        .join(" · ");
    case "handwriting":
      return `${item.character} (0 mistakes)`;
  }
}

export function formatLearnerAnswer(
  item: RegionItem,
  response: ItemResponse,
  words: Readonly<Record<string, RegionWord>>,
): string | null {
  switch (item.type) {
    case "listen-choose":
    case "meaning-choice":
    case "reverse-choice":
    case "fill-blank":
    case "pinyin-choice":
    case "typed-pinyin":
      return typeof response === "string" && response.trim().length > 0 ? response : null;
    case "tone-listen":
      return typeof response === "number" && response >= 1 && response <= 5 ? toneLabel(response) : null;
    case "scramble":
      return Array.isArray(response) && response.length > 0 ? response.join("") : null;
    case "match-pairs": {
      if (typeof response !== "object" || response === null || Array.isArray(response)) return null;
      const map = response as Readonly<Record<string, string>>;
      const entries = item.wordIds
        .filter((id) => typeof map[id] === "string" && map[id].length > 0)
        .map((id) => `${wordLabel(words, id)} → ${wordMeaning(words, map[id])}`);
      return entries.length > 0 ? entries.join(" · ") : null;
    }
    case "handwriting": {
      if (!isHandwritingResponse(response)) return null;
      if (!response.completed) return "Incomplete";
      const pct = Math.round(handwritingMultiplier(response.mistakes) * 100);
      return `${response.mistakes} ${response.mistakes === 1 ? "mistake" : "mistakes"} (${pct}%)`;
    }
  }
}

export function buildAnswerKey(
  items: readonly RegionItem[],
  responses: Readonly<Record<string, ItemResponse>>,
  results: readonly ItemResult[],
  words: Readonly<Record<string, RegionWord>>,
): AnswerKeyEntry[] {
  return items.map((item, index) => {
    const response = responses[item.id];
    const result = results[index] ?? scoreItem(item, response);
    return {
      itemId: item.id,
      item,
      result,
      response,
      promptSummary: formatItemPrompt(item, words),
      learnerAnswer: formatLearnerAnswer(item, response, words),
      correctAnswer: formatCorrectAnswer(item, words),
    };
  });
}

export function gradePaperSession(
  session: PaperSession,
  words: Readonly<Record<string, RegionWord>>,
): GradedPaper {
  const results = session.items.map((item) => scoreItem(item, session.responses[item.id]));
  const score = scorePaper(results);
  const passed = session.kind === "boss" ? passesBoss(score.percent) : undefined;
  const bestScore = Math.max(session.previousBestScore ?? 0, score.percent);
  const answerKey = buildAnswerKey(session.items, session.responses, results, words);
  return {
    kind: session.kind,
    nodeId: session.nodeId,
    planetId: session.planetId,
    regionId: session.regionId,
    paper: session.paper,
    responses: { ...session.responses },
    results,
    score,
    passed,
    bestScore,
    answerKey,
  };
}
