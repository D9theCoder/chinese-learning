/**
 * The preview planets (owner, 2026-11-29): worlds with their chapters, stages
 * and bosses painted, and no course content or dialogue yet. Each has 15
 * chapters of six levels, one shadow duel and a boss. Titles and boss names
 * come from `chapters.json`; nothing here touches the corpus or learner records.
 */
import data from "./chapters.json";
import { indexNodes, regionProgress, type RegionProgress } from "./progress";
import { regionId } from "./planets";

export type PreviewChapter = { title: string; boss: string };

export const PREVIEW_LEVELS = 6;

const chapters: Record<string, readonly PreviewChapter[]> = data;

export const previewChapters = (planetId: string): readonly PreviewChapter[] => (Object.hasOwn(chapters, planetId) ? chapters[planetId] : []);

export const previewChapter = (planetId: string, order: number): PreviewChapter | null => previewChapters(planetId)[order - 1] ?? null;

/** A chapter not started: six levels with one shadow duel after the third, then the boss. */
export function previewProgress(planetId: string, order: number): RegionProgress {
  const full = regionProgress(regionId(planetId, order), PREVIEW_LEVELS, indexNodes([]));
  return { ...full, nodes: full.nodes.filter((view) => view.node.kind !== "assessment" || view.node.index === 1) };
}
