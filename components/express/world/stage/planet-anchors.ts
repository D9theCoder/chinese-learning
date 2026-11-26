"use client";
import { useSyncExternalStore } from "react";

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
  /** A landing's hero planet: lit at dusk, so its night side and lights show. */
  hero: boolean;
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
