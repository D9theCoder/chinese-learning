"use client";
import { useSyncExternalStore } from "react";
import type { GeChanClip, GeChanEyes, GeChanMouth } from "@/lib/express/world/ge-chan-pose";

/**
 * Where the planets are. A screen marks each planet with an empty anchor
 * element (`PlanetGlobe`); the world stage reads the anchors' boxes every frame
 * and paints a 3D globe there in its one canvas, so a planet follows layout,
 * scrolling and CSS transforms (the star chart's travel zoom) without a canvas
 * of its own. Keyed by element: the star chart mounts a phone and a desktop
 * composition, and the hidden one's anchors measure zero and are skipped.
 */
export type AnchorSpec = {
  planetId: string;
  /** A planet still to come: dimmed, in eclipse, never spinning fast. */
  locked: boolean;
  /** Fades the globe out (the star chart hides the other planets while travelling). */
  hidden: boolean;
};

const anchors = new Map<HTMLElement, AnchorSpec>();
const anchorListeners = new Set<() => void>();
const notifyAnchors = () => {
  for (const listener of anchorListeners) listener();
};

/** Adds an anchor, or updates the spec of one already placed. */
export function setAnchor(element: HTMLElement, spec: AnchorSpec) {
  anchors.set(element, spec);
  notifyAnchors();
}

export function removeAnchor(element: HTMLElement) {
  if (anchors.delete(element)) notifyAnchors();
}

export const currentAnchors = (): ReadonlyMap<HTMLElement, AnchorSpec> => anchors;

export function onAnchorsChange(listener: () => void) {
  anchorListeners.add(listener);
  return () => {
    anchorListeners.delete(listener);
  };
}

/**
 * Whether the stage can paint globes: `loading` while its module loads, then
 * `ready`, or `failed` without WebGL (planets then show their still pictures),
 * and `none` outside the world.
 */
export type StageStatus = "none" | "loading" | "ready" | "failed";
let status: StageStatus = "none";
const statusListeners = new Set<() => void>();

export function setStageStatus(next: StageStatus) {
  if (status === next) return;
  status = next;
  for (const listener of statusListeners) listener();
}

const subscribeStatus = (listener: () => void) => {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
};

export function useStageStatus() {
  return useSyncExternalStore(subscribeStatus, () => status, () => "loading" as StageStatus);
}

/**
 * A trail or map for the stage to paint (owner, 2026-11-26: a winding stage
 * path in the planet's own world). The screen registers its box, its scroller
 * and its stops; the stage lays a ground-level scene under them so each pad
 * sits beneath its link, and reads the boxes every frame to follow scrolling.
 */
export type DioramaStop = {
  kind: "level" | "duel" | "boss";
  /** Done, the next stop, still to come, or the boss beaten. */
  state: "done" | "next" | "todo" | "defeated";
  /** Which side of the stop its plaque sits on, per layout (props keep clear of it); `none` when it shows no plaque. */
  label: { phone: "left" | "right" | "below" | "none"; desktop: "left" | "right" | "below" | "none" };
};
/** A planet landing's country (owner, 2026-11-27): province outlines and the coast, in the stops' units. */
export type DioramaMap = {
  phone: { provinces: readonly (readonly { x: number; y: number }[])[]; coast: readonly { x: number; y: number }[] };
  desktop: { provinces: readonly (readonly { x: number; y: number }[])[]; coast: readonly { x: number; y: number }[] };
  /** Per province: lit, the one to continue, or not reached yet (under mist). */
  states: readonly ("lit" | "current" | "dim")[];
};
export type DioramaSpec = {
  planetId: string;
  /** Remembers where Ge-chan last stood, so she hops when the next stop moves on. */
  regionKey: string;
  /** The trail's box: x in percent of its width, y in px from its top. */
  element: HTMLElement;
  /** The scrolling area the scene is cropped to. */
  scroller: HTMLElement;
  phone: { height: number; points: readonly { x: number; y: number }[] };
  desktop: { height: number; points: readonly { x: number; y: number }[] };
  stops: readonly DioramaStop[];
  /** The stop Ge-chan stands on. */
  anchor: number;
  cleared: boolean;
  /** Present on a planet's landing: the stops are capitals and the ground is this country in a sea. */
  map?: DioramaMap;
};

let diorama: DioramaSpec | null = null;

export function setDiorama(spec: DioramaSpec) {
  diorama = spec;
  notifyAnchors();
}

export function clearDiorama(element: HTMLElement) {
  if (diorama?.element !== element) return;
  diorama = null;
  notifyAnchors();
}

export const currentDiorama = () => diorama;

/**
 * Fetches the layer that draws trails and maps, the first time one asks for it.
 * The stage calls the returned function every frame. If the code cannot be
 * fetched, each screen that asks is marked failed and draws itself flat; a
 * reload tries afresh.
 */
export function dioramaLoader(load: () => Promise<void>) {
  let state: "idle" | "asked" | "failed" = "idle";
  return () => {
    if (!diorama || state === "asked") return;
    if (state === "failed") return markDioramaFailed(diorama.planetId);
    state = "asked";
    load().catch(() => {
      state = "failed";
      if (diorama) markDioramaFailed(diorama.planetId);
    });
  };
}

/**
 * Planets whose painted art failed to load (offline on a first visit, say).
 * Their trails draw themselves flat for the rest of the session, and the stage
 * stops asking for the art again; a reload tries afresh.
 */
const failedDioramas = new Set<string>();
const failedListeners = new Set<() => void>();

export function markDioramaFailed(planetId: string) {
  if (failedDioramas.has(planetId)) return;
  failedDioramas.add(planetId);
  for (const listener of failedListeners) listener();
}

export const dioramaFailed = (planetId: string) => failedDioramas.has(planetId);

const subscribeFailed = (listener: () => void) => {
  failedListeners.add(listener);
  return () => {
    failedListeners.delete(listener);
  };
};

export function useDioramaFailed(planetId: string) {
  return useSyncExternalStore(subscribeFailed, () => failedDioramas.has(planetId), () => false);
}

/**
 * Planets whose globe surface map failed to load (offline on a first visit,
 * say). Their `PlanetGlobe` anchors show the rendered still meanwhile; the
 * stage retries the map and clears the mark once it arrives.
 */
const failedGlobes = new Set<string>();
const globeListeners = new Set<() => void>();

export function setGlobeFailed(planetId: string, failed: boolean) {
  if (failed === failedGlobes.has(planetId)) return;
  if (failed) failedGlobes.add(planetId);
  else failedGlobes.delete(planetId);
  for (const listener of globeListeners) listener();
}

const subscribeGlobes = (listener: () => void) => {
  globeListeners.add(listener);
  return () => {
    globeListeners.delete(listener);
  };
};

export function useGlobeFailed(planetId: string) {
  return useSyncExternalStore(subscribeGlobes, () => failedGlobes.has(planetId), () => false);
}

/**
 * A screen that stands in the planet's town although its route is the orbit
 * landing: the arrival scene (Ge-chan has just landed, so the lines play in
 * the street, not in space).
 */
let streetOverride: string | null = null;
const overrideListeners = new Set<() => void>();

export function setStreetOverride(planetId: string | null) {
  if (streetOverride === planetId) return;
  streetOverride = planetId;
  for (const listener of overrideListeners) listener();
}

const subscribeOverride = (listener: () => void) => {
  overrideListeners.add(listener);
  return () => {
    overrideListeners.delete(listener);
  };
};

export function useStreetOverride() {
  return useSyncExternalStore(subscribeOverride, () => streetOverride, () => null);
}

/**
 * The boss on a duel or boss screen. `BossStage` marks a square with an empty
 * anchor; the world stage paints the boss there in its one canvas and reports
 * which anchors it is painting, so the screen shows the boss's still until then
 * (loading, no WebGL, art that failed) and never an empty box.
 */
export type BossAnchorSpec = {
  planetId: string;
  /** The chapter whose boss stands here, `r01` to `r15`. */
  chapter: string;
  /** A shadow duel: the boss's ink-violet shadow. */
  shadow: boolean;
  /** At rest, beaten (redeemed), or having survived the paper. */
  pose: "idle" | "defeated" | "triumphant";
  /**
   * The paper's talisman shield, one card per question: the first `cracked`
   * are burned (questions left forward; never the answers). Absent off a paper.
   */
  shield?: { count: number; cracked: number } | null;
  /** The paper's intro: the shield's cards form around the boss. */
  intro?: boolean;
  /** The reveal's latest beat; each new `beat` plays once. */
  reaction?: { kind: "hit" | "partial" | "miss"; beat: number } | null;
};

const bossAnchors = new Map<HTMLElement, BossAnchorSpec>();

export function setBossAnchor(element: HTMLElement, spec: BossAnchorSpec) {
  bossAnchors.set(element, spec);
  notifyAnchors();
}

export function removeBossAnchor(element: HTMLElement) {
  if (bossAnchors.delete(element)) notifyAnchors();
}

export const currentBossAnchors = (): ReadonlyMap<HTMLElement, BossAnchorSpec> => bossAnchors;

const paintedBosses = new Set<HTMLElement>();
const paintedListeners = new Set<() => void>();

/** The stage says whether it is painting the boss at this anchor. */
export function setBossPainted(element: HTMLElement, painted: boolean) {
  if (painted === paintedBosses.has(element)) return;
  if (painted) paintedBosses.add(element);
  else paintedBosses.delete(element);
  for (const listener of paintedListeners) listener();
}

const subscribePainted = (listener: () => void) => {
  paintedListeners.add(listener);
  return () => {
    paintedListeners.delete(listener);
  };
};

export function useBossPainted(element: HTMLElement | null) {
  return useSyncExternalStore(subscribePainted, () => (element ? paintedBosses.has(element) : false), () => false);
}

/**
 * A live 3D cast figure painted by the world stage at a screen's anchor box
 * (LevelClear celebration, practice mascot beside the question, dialogue).
 * The screen keeps the character's still until the stage reports this anchor
 * painted, and falls back to the still without WebGL or if the model fails.
 */
export type FigureAnchorSpec = {
  castId: "ge-chan";
  clip: GeChanClip;
  eyes: GeChanEyes;
  mouth: GeChanMouth;
  blink?: boolean;
  talk?: boolean;
  /** Facing angle in radians (positive turns toward viewer's right, matching the 3/4 stills). */
  yaw?: number;
};

const figureAnchors = new Map<HTMLElement, FigureAnchorSpec>();

export function setFigureAnchor(element: HTMLElement, spec: FigureAnchorSpec) {
  figureAnchors.set(element, spec);
  notifyAnchors();
}

export function removeFigureAnchor(element: HTMLElement) {
  if (figureAnchors.delete(element)) notifyAnchors();
}

export const currentFigureAnchors = (): ReadonlyMap<HTMLElement, FigureAnchorSpec> => figureAnchors;

const paintedFigures = new Set<HTMLElement>();
const figurePaintedListeners = new Set<() => void>();

/** The stage reports whether it is painting the 3D figure at this anchor. */
export function setFigurePainted(element: HTMLElement, painted: boolean) {
  if (painted === paintedFigures.has(element)) return;
  if (painted) paintedFigures.add(element);
  else paintedFigures.delete(element);
  for (const listener of figurePaintedListeners) listener();
}

const subscribeFigurePainted = (listener: () => void) => {
  figurePaintedListeners.add(listener);
  return () => {
    figurePaintedListeners.delete(listener);
  };
};

export function useFigurePainted(element: HTMLElement | null) {
  return useSyncExternalStore(
    subscribeFigurePainted,
    () => (element ? paintedFigures.has(element) : false),
    () => false,
  );
}
