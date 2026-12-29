"use client";
import * as React from "react";
import type { InkStage } from "@/components/ui/ink-stage";

// The WebGL ink lives in its own chunk (three.js): fetched when the browser is
// idle, so the first hover usually finds it ready and the page never waits on it.
type StageModule = typeof import("@/components/ui/ink-stage");
let stageModule: StageModule | null = null;
let stageRequest: Promise<void> | null = null;
function loadStage() {
  stageRequest ??= import("@/components/ui/ink-stage")
    .then((module) => {
      stageModule = module;
    })
    .catch(() => undefined);
  return stageRequest;
}

/** Live nodes of one hub tile that the ink-carve timeline drives each frame. */
export type InkCarveParts = {
  tile: HTMLElement | null;
  flood: SVGCircleElement | null;
  wash: SVGCircleElement | null;
  dilate: SVGFEMorphologyElement | null;
  displace: SVGFEDisplacementMapElement | null;
  blur: SVGFEGaussianBlurElement | null;
  goo: SVGFEGaussianBlurElement | null;
  scatter: SVGFEDisplacementMapElement | null;
  gooGroup: SVGGElement | null;
  seal: SVGGElement | null;
  brush: SVGGElement | null;
};

// One forward timeline (ms). Entering scrubs forward from wherever it is;
// leaving rewinds faster, so a quick pass of the pointer never stutters.
const total = 1700;
// The WebGL pour is meant to be watched, about two and a half seconds; the
// brush starts letting go almost as soon as the ink touches the paper.
const glFlood = 2000;
// Each character turns for this long, starting as the ink front reaches it.
const glMorph = 1000;
const glTotal = 2500;
const outQuad = (value: number) => 1 - (1 - value) ** 2;
/** Timeline ms at which the flood's reach passes a fraction of the distance (inverse of the pour's easing). */
const floodReaches = (fraction: number) => glFlood * (1 - (1 - Math.min(fraction, 0.97)) ** (1 / 2.2));
// Timeline ms per real ms: the whole ink-to-seal turn runs in about a second,
// unhurried enough to watch the ink settle.
const speed = 1.4;
// The whole pour, morph and settle plays this much faster than authored
// (1.8 = 80% faster). Reduced motion keeps its own short timeline.
const pace = 1.8;
const rewind = 2.2;
const reducedTotal = 220;
// Touch: a press held this long plays the carve from the finger and keeps the
// link from navigating; a quicker tap navigates as before.
const holdMs = 250;
// The first-visit reveal plays once per device for the first tile that scrolls
// into the middle of a phone screen, then never again.
const revealMs = 2000;
const revealKey = "hub-ink-revealed";
let revealedThisLoad = false;
const revealSeen = () => {
  if (revealedThisLoad) return true;
  try {
    return window.localStorage.getItem(revealKey) === "1";
  } catch {
    // Storage blocked: the reveal can only be limited to this page load.
    return false;
  }
};
const markRevealSeen = () => {
  revealedThisLoad = true;
  try {
    window.localStorage.setItem(revealKey, "1");
  } catch {
    // Storage blocked: the next load will show the reveal again.
  }
};
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const span = (time: number, from: number, length: number) => clamp((time - from) / length);
const outCubic = (value: number) => 1 - (1 - value) ** 3;
const inQuad = (value: number) => value * value;

export function useInkCarve(parts: React.RefObject<InkCarveParts>) {
  const state = React.useRef({
    time: 0,
    wanted: false,
    frame: 0,
    last: 0,
    reach: 0,
    reduced: false,
    hovered: false,
    focused: false,
    // Touch press held past holdMs; the carve is playing from the finger.
    pressing: false,
    // The press turned into a carve, so the click that ends it must not navigate.
    held: false,
    holdTimer: 0,
    // The first-visit reveal is playing on this tile.
    revealing: false,
    revealTimer: 0,
    stage: null as InkStage | null,
    gl: false,
    // Distance from the pour's origin to the title: the copy turns over when ink reaches it.
    glTitle: null as number | null,
    // Per character: when the ink reaches it, and the timeline's end once the last has turned.
    glStarts: [0] as number[],
    glLength: glTotal,
  });

  const render = React.useCallback(() => {
    const { tile, flood, wash, dilate, displace, blur, goo, scatter, gooGroup } = parts.current;
    const current = state.current;
    if (!tile) return;
    const time = current.time;
    const style = tile.style;
    if (current.gl && current.stage) {
      // WebGL ink: the drop blooms slowly, and the brush script dissolves into
      // the wet ink while the seal condenses out of it in one continuous field.
      // Spreading slows as the paper drinks the ink: a quick impact, then a long creep.
      const flood = 1 - (1 - span(time, 0, glFlood)) ** 2.2;
      current.stage.render({ flood, morph: current.glStarts.map((start) => outQuad(span(time, start, glMorph))) });
      tile.toggleAttribute("data-gl", time > 0);
      tile.toggleAttribute("data-ink", current.glTitle !== null && flood * current.reach * 0.9 > current.glTitle);
      style.setProperty("--ink-copy", span(time, current.glLength - 300, 300).toFixed(3));
      return;
    }
    tile.removeAttribute("data-gl");
    if (current.reduced) {
      // Reduced motion: the tile and scripts cross-fade in place, nothing travels.
      const fade = clamp(time / reducedTotal);
      flood?.setAttribute("r", String(current.reach));
      tile.style.setProperty("--flood-opacity", String(fade));
      style.setProperty("--brush-opacity", String(1 - fade));
      style.setProperty("--seal-fill", String(fade));
      style.setProperty("--ink-copy", String(fade));
      gooGroup?.removeAttribute("filter");
      tile.toggleAttribute("data-ink", fade > 0.5);
      return;
    }
    const floodProgress = outCubic(span(time, 0, 900));
    const radius = floodProgress * current.reach;
    flood?.setAttribute("r", radius.toFixed(1));
    wash?.setAttribute("r", (radius ? radius * 1.08 + 14 : 0).toFixed(1));
    tile.style.setProperty("--flood-opacity", "1");
    tile.toggleAttribute("data-ink", floodProgress > 0.38);

    // The brush swells, runs and blurs into wet ink before it disappears.
    const bleed = inQuad(span(time, 0, 620));
    dilate?.setAttribute("radius", (bleed * 46).toFixed(1));
    displace?.setAttribute("scale", (bleed * 520).toFixed(1));
    blur?.setAttribute("stdDeviation", (span(time, 220, 400) ** 1.5 * 22).toFixed(1));
    // The brush scatters into the spill and is gone before the seal appears;
    // the seal then gathers out of drifting ink drops that pull together.
    style.setProperty("--brush-opacity", String(1 - outCubic(span(time, 260, 520))));
    style.setProperty("--seal-fill", span(time, 640, 200).toFixed(3));
    const gather = span(time, 640, 900);
    const pull = (1 - outCubic(gather)) ** 1.3;
    scatter?.setAttribute("scale", (pull * 1100).toFixed(0));
    goo?.setAttribute(
      "stdDeviation",
      (Math.sin(Math.min(1, gather * 1.15) * Math.PI) ** 0.7 * 46 + pull * 14).toFixed(1),
    );
    style.setProperty("--ink-copy", span(time, 1500, 200).toFixed(3));
    if (gooGroup) {
      if (gather > 0 && gather < 1) gooGroup.setAttribute("filter", gooGroup.dataset.gather ?? "");
      else gooGroup.removeAttribute("filter");
    }
  }, [parts]);

  // Runs frames until the timeline settles at either end.
  const run = React.useCallback(() => {
    const current = state.current;
    const step = () => {
      const now = performance.now();
      const elapsed = Math.min(64, now - current.last);
      current.last = now;
      const length = current.reduced ? reducedTotal : current.gl ? current.glLength : total;
      current.time = Math.min(
        length,
        Math.max(
          0,
          current.time + (current.reduced ? 1 : (current.gl ? 1 : speed) * pace) * (current.wanted ? elapsed : -elapsed * rewind),
        ),
      );
      render();
      const settled = current.wanted ? current.time >= length : current.time <= 0;
      current.frame = settled ? 0 : requestAnimationFrame(step);
    };
    current.last = performance.now();
    current.frame = requestAnimationFrame(step);
  }, [render]);

  // Cuts the inverted-text mask from the seal's outlines in tile coordinates.
  const cutMask = React.useCallback(() => {
    const { tile, seal } = parts.current;
    const matrix = seal?.getScreenCTM();
    if (!tile || !seal || !matrix) return;
    const box = tile.getBoundingClientRect();
    const paths = Array.from(
      seal.querySelectorAll("path"),
      (path) => `<path d="${path.getAttribute("d")}"/>`,
    ).join("");
    const transform = `matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.e - box.left} ${matrix.f - box.top})`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}"><g transform="${transform}">${paths}</g></svg>`;
    tile.style.setProperty("--ink-mask", `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  }, [parts]);

  const play = React.useCallback(
    (origin?: { x: number; y: number }) => {
      const current = state.current;
      const { tile, flood, wash } = parts.current;
      const wanted = current.hovered || current.focused || current.pressing || current.revealing;
      if (wanted === current.wanted && current.frame) return;
      current.wanted = wanted;
      if (wanted && current.time === 0 && tile) {
        cutMask();
        current.gl = false;
        // A fresh flood starts where the pointer entered, or at the mark for keyboard focus.
        const box = tile.getBoundingClientRect();
        current.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const x = origin ? origin.x - box.left : box.width - 70;
        const y = origin ? origin.y - box.top : 60;
        const reach = Math.max(
          Math.hypot(x, y),
          Math.hypot(box.width - x, y),
          Math.hypot(x, box.height - y),
          Math.hypot(box.width - x, box.height - y),
        );
        current.reach = current.reduced ? reach * 2 : reach + 48;
        for (const circle of [flood, wash]) {
          circle?.setAttribute("cx", x.toFixed(0));
          circle?.setAttribute("cy", y.toFixed(0));
        }
        const { brush, seal } = parts.current;
        if (!current.reduced && stageModule && brush && seal) {
          current.stage ??= stageModule.createInkStage({ tile, brush, seal });
          if (current.stage) {
            const distances = current.stage.prepare({ x, y }, current.reach);
            // The ink front averages a little under the full reach; starting just
            // before it lands lets the turn begin as the ink touches the stroke.
            current.glStarts = distances.map((distance) => Math.max(0, floodReaches(distance / (current.reach * 0.85)) - 60));
            current.glLength = Math.max(glTotal, Math.max(...current.glStarts) + glMorph + 300);
            // Aim between the title and the description, so most of the copy
            // turns over once the ink actually lies under it.
            const title = tile.querySelector(".hub-title")?.getBoundingClientRect();
            const words = tile.querySelector(".hub-description")?.getBoundingClientRect() ?? title;
            current.glTitle =
              title && words
                ? Math.hypot(
                    title.left + Math.min(80, title.width / 2) - box.left - x,
                    (title.top + words.bottom) / 2 - box.top - y,
                  )
                : null;
            current.gl = true;
          }
        }
      }
      if (!current.frame) run();
    },
    [cutMask, parts, run],
  );

  // First visit on a phone: the first tile to reach the middle of the screen plays the carve once.
  React.useEffect(() => {
    const current = state.current;
    const tile = parts.current.tile;
    if (!tile || !window.matchMedia("(hover: none) and (pointer: coarse)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || revealSeen()) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        if (revealSeen()) return;
        markRevealSeen();
        const box = tile.getBoundingClientRect();
        current.revealing = true;
        play({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
        current.revealTimer = window.setTimeout(() => {
          current.revealTimer = 0;
          current.revealing = false;
          play();
        }, revealMs);
      },
      { rootMargin: "-35% 0px -35% 0px" },
    );
    observer.observe(tile);
    return () => {
      observer.disconnect();
      window.clearTimeout(current.revealTimer);
    };
  }, [parts, play]);

  React.useEffect(() => {
    const current = state.current;
    let idle = 0;
    // A phone that has seen the reveal only pours ink on a long press, which starts the
    // download itself, so an ordinary visit does not parse three.js.
    const pressOnly = window.matchMedia("(hover: none) and (pointer: coarse)").matches && revealSeen();
    if (!pressOnly && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      idle = window.requestIdleCallback
        ? window.requestIdleCallback(() => void loadStage(), { timeout: 2500 })
        : window.setTimeout(() => void loadStage(), 1200);
    }
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      cancelAnimationFrame(current.frame);
      current.stage?.dispose();
      current.stage = null;
    };
  }, []);

  // Lifts a touch press: a carve that was playing rewinds, as leaving with a mouse does.
  const endPress = () => {
    const current = state.current;
    window.clearTimeout(current.holdTimer);
    current.holdTimer = 0;
    if (!current.pressing) return;
    current.pressing = false;
    play();
  };

  return {
    onPointerEnter(event: React.PointerEvent) {
      // Touch presses are handled by onPointerDown; hover needs a pointer that lingers.
      if (event.pointerType === "touch") return;
      state.current.hovered = true;
      play({ x: event.clientX, y: event.clientY });
    },
    onPointerLeave(event: React.PointerEvent) {
      if (event.pointerType === "touch") return;
      state.current.hovered = false;
      play();
    },
    onPointerDown(event: React.PointerEvent) {
      const current = state.current;
      current.held = false;
      if (event.pointerType !== "touch") return;
      // A quick tap navigates at once; a press that lasts plays the carve from the finger.
      window.clearTimeout(current.holdTimer);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) void loadStage();
      const origin = { x: event.clientX, y: event.clientY };
      current.holdTimer = window.setTimeout(() => {
        current.holdTimer = 0;
        current.pressing = true;
        current.held = true;
        play(origin);
      }, holdMs);
    },
    onPointerUp(event: React.PointerEvent) {
      if (event.pointerType !== "touch") return;
      endPress();
    },
    onPointerCancel(event: React.PointerEvent) {
      if (event.pointerType !== "touch") return;
      // The browser took the gesture (usually a scroll): no navigation and no carve.
      state.current.held = false;
      endPress();
    },
    onClick(event: React.MouseEvent) {
      // The click that ends a carved press stays on the tile; a second tap navigates.
      if (!state.current.held) return;
      state.current.held = false;
      event.preventDefault();
    },
    onContextMenu(event: React.MouseEvent) {
      // Long-press on Android would otherwise open the link menu over the carve.
      if (state.current.held) event.preventDefault();
    },
    onFocus(event: React.FocusEvent<HTMLElement>) {
      // The surface itself, or a control inside it, reached from the keyboard.
      if (!(event.target instanceof Element) || !event.target.matches(":focus-visible")) return;
      state.current.focused = true;
      play();
    },
    onBlur() {
      state.current.focused = false;
      play();
    },
  };
}
