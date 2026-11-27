import { worldHref, type WorldPath } from "@/lib/express/routes";
import type { NodeView, RegionProgress } from "./progress";
import { BOSS_PASS_MARK } from "./rules";

/** Translates a message key; the model never imports the i18n layer so it stays pure. */
export type Translate = (key: string, params?: Record<string, string | number>) => string;

export type TrailPoint = { x: number; y: number };
export type TrailLayout = { height: number; points: TrailPoint[] };

export type TrailStopState =
  | "done"
  | "next"
  | "todo" // a level not done yet
  | "untried"
  | "scored" // a shadow duel
  | "ready"
  | "not-ready"
  | "defeated"; // a boss

export type LabelSide = "left" | "right" | "below";

export type TrailStop = {
  key: string;
  kind: "level" | "duel" | "boss";
  /** Level number, duel number, or 0 for the boss. */
  index: number;
  href: string;
  /** The plain name beside the tile. */
  title: string;
  /** One short sentence-case line under the title, or null. */
  note: string | null;
  /** Stars earned on a done level, 0 otherwise; drawn under the title. */
  stars: 0 | 1 | 2 | 3;
  /** The link's accessible name: kind, title and state in words. */
  name: string;
  state: TrailStopState;
  /** True for the one stop Continue would open. */
  next: boolean;
  /** Where the label sits beside the tile, per layout. */
  label: { phone: LabelSide; desktop: LabelSide };
};

export type Trail = {
  stops: TrailStop[];
  /** The stop Continue would open, or null when the boss is beaten. */
  nextKey: string | null;
  /** "2 of 5 levels done. Boss not beaten." */
  summary: string;
  /** Best shadow duel score, or null when none was tried. */
  duelBest: number | null;
  bossReady: boolean;
  /** The boss was fought and not beaten yet. */
  bossLost: boolean;
  cleared: boolean;
  phone: TrailLayout;
  desktop: TrailLayout;
};

type Step = { kind: "level"; index: number } | { kind: "assessment"; index: number } | { kind: "boss" };

/**
 * The step Continue opens in a region when no session is saved: the first level
 * not done, then the boss (G2: there is no forced order, this is only the hint).
 */
export function pendingStep(progress: RegionProgress): Step {
  const level = progress.nodes.find((view) => view.node.kind === "level" && !("done" in view && view.done));
  return level && level.node.kind === "level" ? { kind: "level", index: level.node.index } : { kind: "boss" };
}

/* ---- Layout ------------------------------------------------------------- */

/** Phone: a two-column zigzag climbing a tall scrolling column. `x` is a percent of the width, `y` px from the top. */
export const PHONE_STEP = 78;
const PHONE_BOSS: TrailPoint = { x: 38, y: 80 };
const PHONE_BOSS_GAP = 124;
const PHONE_BOTTOM = 68;
const PHONE_RIGHT = [64, 67, 70, 66];
const PHONE_LEFT = [28, 32, 27, 31];

/** From 1040px (`--breakpoint-lg`): the same climb, looser, across the wide area. */
export const DESKTOP_STEP = 66;
const DESKTOP_BOSS: TrailPoint = { x: 84, y: 70 };
const DESKTOP_BOSS_GAP = 96;
const DESKTOP_BOTTOM = 56;

/* The column alternates by distance from the boss, so the last stop always sits on the boss's side of the climb. */
export function phoneTrail(count: number): TrailLayout {
  const top = PHONE_BOSS.y + PHONE_BOSS_GAP;
  const points = Array.from({ length: count }, (_, i): TrailPoint => {
    const j = count - 1 - i;
    return { x: (j % 2 === 0 ? PHONE_LEFT : PHONE_RIGHT)[Math.floor(j / 2) % 4], y: top + j * PHONE_STEP };
  });
  const last = points[0]?.y ?? top;
  return { height: last + PHONE_BOTTOM, points: [...points, PHONE_BOSS] };
}

export function desktopTrail(count: number): TrailLayout {
  const top = DESKTOP_BOSS.y + DESKTOP_BOSS_GAP;
  const points = Array.from({ length: count }, (_, i): TrailPoint => {
    const j = count - 1 - i;
    const t = count > 1 ? i / (count - 1) : 0;
    return { x: 36 + 30 * t + (j % 2 === 0 ? -11 : 11), y: top + j * DESKTOP_STEP };
  });
  const last = points[0]?.y ?? top;
  return { height: last + DESKTOP_BOTTOM, points: [...points, DESKTOP_BOSS] };
}

/** A smooth S-curve through the points, as an SVG path in the layout's `0 0 100 height` box. */
export function trailPath(points: readonly TrailPoint[]): string {
  if (points.length < 2) return "";
  let d = `M${fmt(points[0].x)} ${fmt(points[0].y)}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const mid = (a.y + b.y) / 2;
    d += `C${fmt(a.x)} ${fmt(mid)} ${fmt(b.x)} ${fmt(mid)} ${fmt(b.x)} ${fmt(b.y)}`;
  }
  return d;
}
const fmt = (n: number) => Math.round(n * 10) / 10;

/** Which side of its tile a stop's label sits: toward the neighbour, away from the route's diagonals. */
function labelSide(points: readonly TrailPoint[], i: number): "left" | "right" {
  const neighbour = points[i + 1] ?? points[i - 1];
  return neighbour && points[i].x > neighbour.x ? "left" : "right";
}

/* ---- The model ----------------------------------------------------------- */

export type TrailInput = {
  planetId: string;
  order: number;
  progress: RegionProgress;
  levelTitles: ReadonlyMap<number, string>;
  /** The saved session's path when it points into this region. */
  session: WorldPath | null;
  /** The boss's authored name; the plain word "Boss" when none is written yet. */
  bossName?: string | null;
  /** Text for the boss tile and for a stop with no authored title. */
  t: Translate;
};

export function buildTrail({ planetId, order, progress, levelTitles, session, bossName, t }: TrailInput): Trail {
  const views = progress.nodes.filter((view): view is Exclude<NodeView, { node: { kind: "boss" } }> => view.node.kind !== "boss");
  const bossView = progress.nodes.find((view) => view.node.kind === "boss");
  const cleared = progress.cleared;

  const duelScores = progress.nodes.flatMap((view) =>
    view.node.kind === "assessment" && "bestScore" in view && view.bestScore !== null ? [view.bestScore] : [],
  );
  const duelBest = duelScores.length ? Math.max(...duelScores) : null;
  const bossReady = duelBest !== null && duelBest >= BOSS_PASS_MARK;

  const sessionStep: Step | null =
    session && "order" in session && session.order === order && session.planetId === planetId
      ? session.kind === "level"
        ? { kind: "level", index: session.index }
        : session.kind === "assessment"
          ? { kind: "assessment", index: session.index }
          : session.kind === "boss"
            ? { kind: "boss" }
            : null
      : null;
  const wanted: Step | null = sessionStep ?? (cleared ? null : pendingStep(progress));
  const isNext = (kind: "level" | "assessment" | "boss", index: number) =>
    wanted !== null && wanted.kind === kind && ("index" in wanted ? wanted.index === index : true);

  const phone = phoneTrail(views.length);
  const desktop = desktopTrail(views.length);

  const sides = (next: boolean, i: number): TrailStop["label"] =>
    next ? { phone: "below", desktop: "below" } : { phone: labelSide(phone.points, i), desktop: labelSide(desktop.points, i) };

  const stops: TrailStop[] = views.map((view, i): TrailStop => {
    if (view.node.kind === "level") {
      const index = view.node.index;
      const done = "done" in view && view.done;
      const stars = "stars" in view ? view.stars : 0;
      const next = isNext("level", index);
      const title = levelTitles.get(index) ?? t("Level {index}", { index });
      const state: TrailStopState = next ? "next" : done ? "done" : "todo";
      const stateWords = next
        ? t("next")
        : done
          ? stars === 1
            ? t("done, 1 star")
            : t("done, {count} stars", { count: stars })
          : t("not started");
      return {
        key: view.node.id,
        kind: "level",
        index,
        href: worldHref({ kind: "level", planetId, order, index }),
        title,
        note: null,
        stars: next ? 0 : stars,
        name: t("Level {index}, {title}, {state}", { index, title, state: stateWords }),
        state,
        next,
        label: sides(next, i),
      };
    }
    const index = view.node.index;
    const best = "bestScore" in view ? view.bestScore : null;
    const next = isNext("assessment", index);
    const title = t("Shadow duel");
    const note = best !== null ? t("Best {score}%", { score: best }) : next ? null : t("Not tried");
    return {
      key: view.node.id,
      kind: "duel",
      index,
      href: worldHref({ kind: "assessment", planetId, order, index }),
      title,
      note,
      stars: 0,
      name: t("Shadow duel {index}, {state}", {
        index,
        state: best !== null ? t("best {score}%", { score: best }) : t("not tried"),
      }),
      state: best !== null ? "scored" : "untried",
      next,
      label: sides(next, i),
    };
  });

  const bossNext = isNext("boss", 0);
  const bossBest = bossView && "bestScore" in bossView ? bossView.bestScore : null;
  const bossStatus = bossView && "status" in bossView ? bossView.status : "untried";
  const bossNote = cleared
    ? t("Beaten. Best {score}%.", { score: bossBest ?? BOSS_PASS_MARK })
    : bossReady
      ? t("Ready. Your shadow duel scored {score}%.", { score: duelBest ?? BOSS_PASS_MARK })
      : bossStatus === "not-defeated"
        ? t("Not beaten yet. Best {score}%.", { score: bossBest ?? 0 })
        : views.some((view) => view.node.kind === "assessment")
          ? t("Not ready yet. Win a shadow duel at {mark}% to get ready.", { mark: BOSS_PASS_MARK })
          : t("Score {mark}% to beat it.", { mark: BOSS_PASS_MARK });
  const bossState: TrailStopState = cleared ? "defeated" : bossReady ? "ready" : "not-ready";
  stops.push({
    key: bossView?.node.id ?? `${planetId}-r${order}-boss`,
    kind: "boss",
    index: 0,
    href: worldHref({ kind: "boss", planetId, order }),
    title: bossName ?? t("Boss"),
    note: bossNote,
    stars: 0,
    name: t("{boss}, {state}", {
      boss: bossName ?? t("Boss"),
      state: cleared ? t("beaten") : bossReady ? t("ready") : t("not ready yet"),
    }),
    state: bossState,
    next: bossNext,
    // Beside the boss, so the plaque never covers his platform.
    label: { phone: "right", desktop: "left" },
  });

  const nextStop = stops.find((stop) => stop.next) ?? null;
  const total = progress.levelsTotal;
  const summary = cleared
    ? t("{done} of {total} levels done. Boss beaten.", { done: progress.levelsDone, total })
    : t("{done} of {total} levels done. Boss not beaten.", { done: progress.levelsDone, total });

  return { stops, nextKey: nextStop?.key ?? null, summary, duelBest, bossReady, cleared, bossLost: !cleared && bossStatus === "not-defeated", phone, desktop };
}
