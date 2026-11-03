"use client";
import * as React from "react";

/** Live nodes of one hub tile that the ink-carve timeline drives each frame. */
export type InkCarveParts = {
  tile: HTMLElement | null;
  flood: SVGCircleElement | null;
  wash: SVGCircleElement | null;
  dilate: SVGFEMorphologyElement | null;
  displace: SVGFEDisplacementMapElement | null;
  blur: SVGFEGaussianBlurElement | null;
  chips: SVGPathElement[];
};
export type InkChip = { x: number; y: number; vx: number; vy: number; spin: number; size: number; start: number };

// One forward timeline (ms). Entering scrubs forward from wherever it is;
// leaving rewinds faster, so a quick pass of the pointer never stutters.
const total = 1700;
const rewind = 2.4;
const reducedTotal = 220;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const span = (time: number, from: number, length: number) => clamp((time - from) / length);
const outCubic = (value: number) => 1 - (1 - value) ** 3;
const inQuad = (value: number) => value * value;

export function useInkCarve(parts: React.RefObject<InkCarveParts>, chips: readonly InkChip[]) {
  const state = React.useRef({ time: 0, wanted: false, frame: 0, last: 0, reach: 0, reduced: false, hovered: false, focused: false });

  const render = React.useCallback(() => {
    const { tile, flood, wash, dilate, displace, blur } = parts.current;
    const current = state.current;
    if (!tile) return;
    const time = current.time;
    const style = tile.style;
    if (current.reduced) {
      // Reduced motion: the tile and scripts cross-fade in place, nothing travels.
      const fade = clamp(time / reducedTotal);
      flood?.setAttribute("r", String(current.reach));
      tile.style.setProperty("--flood-opacity", String(fade));
      style.setProperty("--brush-opacity", String(1 - fade));
      style.setProperty("--seal-fill", String(fade));
      style.setProperty("--carve", fade ? "1" : "0");
      style.setProperty("--trace-opacity", "0");
      style.setProperty("--seal-scale", "1");
      style.setProperty("--gleam", "0");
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
    dilate?.setAttribute("radius", (bleed * 38).toFixed(1));
    displace?.setAttribute("scale", (bleed * 240).toFixed(1));
    blur?.setAttribute("stdDeviation", (span(time, 220, 400) ** 1.5 * 22).toFixed(1));
    style.setProperty("--brush-opacity", String(1 - span(time, 300, 360)));

    // The seal is cut contour by contour, then filled, then catches the light.
    style.setProperty("--carve", span(time, 380, 800).toFixed(3));
    const fill = outCubic(span(time, 1060, 320));
    style.setProperty("--seal-fill", fill.toFixed(3));
    style.setProperty("--trace-opacity", (1 - fill * 0.85).toFixed(3));
    style.setProperty("--seal-scale", (1.08 - 0.08 * outCubic(span(time, 380, 1000))).toFixed(4));
    style.setProperty("--gleam", span(time, 1300, 400).toFixed(3));

    const forward = current.wanted;
    parts.current.chips.forEach((chip, index) => {
      const data = chips[index];
      if (!chip || !data) return;
      const seconds = (time - data.start * total) / 1000;
      if (!forward || seconds <= 0 || seconds > 0.7) { chip.setAttribute("opacity", "0"); return; }
      const x = data.x + data.vx * seconds;
      const y = data.y + data.vy * seconds + 1900 * seconds * seconds;
      chip.setAttribute("transform", `translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${(data.spin * seconds).toFixed(0)}) scale(${data.size.toFixed(2)})`);
      chip.setAttribute("opacity", (1 - seconds / 0.7).toFixed(2));
    });
  }, [chips, parts]);

  // Runs frames until the timeline settles at either end.
  const run = React.useCallback(() => {
    const current = state.current;
    const step = (now: number) => {
      const elapsed = Math.min(64, now - current.last);
      current.last = now;
      const length = current.reduced ? reducedTotal : total;
      current.time = Math.min(length, Math.max(0, current.time + (current.wanted ? elapsed : -elapsed * rewind)));
      render();
      const settled = current.wanted ? current.time >= length : current.time <= 0;
      current.frame = settled ? 0 : requestAnimationFrame(step);
    };
    current.last = performance.now();
    current.frame = requestAnimationFrame(step);
  }, [render]);

  const play = React.useCallback((origin?: { x: number; y: number }) => {
    const current = state.current;
    const { tile, flood, wash } = parts.current;
    const wanted = current.hovered || current.focused;
    if (wanted === current.wanted && current.frame) return;
    current.wanted = wanted;
    if (wanted && current.time === 0 && tile) {
      // A fresh flood starts where the pointer entered, or at the mark for keyboard focus.
      const box = tile.getBoundingClientRect();
      current.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const x = origin ? origin.x - box.left : box.width - 70;
      const y = origin ? origin.y - box.top : 60;
      const reach = Math.max(Math.hypot(x, y), Math.hypot(box.width - x, y), Math.hypot(x, box.height - y), Math.hypot(box.width - x, box.height - y));
      current.reach = current.reduced ? reach * 2 : reach + 48;
      for (const circle of [flood, wash]) {
        circle?.setAttribute("cx", x.toFixed(0));
        circle?.setAttribute("cy", y.toFixed(0));
      }
    }
    if (!current.frame) run();
  }, [parts, run]);

  React.useEffect(() => () => cancelAnimationFrame(state.current.frame), []);

  return {
    onPointerEnter(event: React.PointerEvent) {
      // Touch taps navigate at once; the carve is for a pointer that lingers.
      if (event.pointerType === "touch") return;
      state.current.hovered = true;
      play({ x: event.clientX, y: event.clientY });
    },
    onPointerLeave(event: React.PointerEvent) {
      if (event.pointerType === "touch") return;
      state.current.hovered = false;
      play();
    },
    onFocus(event: React.FocusEvent<HTMLElement>) {
      if (!event.currentTarget.matches(":focus-visible")) return;
      state.current.focused = true;
      play();
    },
    onBlur() {
      state.current.focused = false;
      play();
    },
  };
}
