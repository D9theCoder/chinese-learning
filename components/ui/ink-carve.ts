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
  goo: SVGFEGaussianBlurElement | null;
  scatter: SVGFEDisplacementMapElement | null;
  gooGroup: SVGGElement | null;
  seal: SVGGElement | null;
};

// One forward timeline (ms). Entering scrubs forward from wherever it is;
// leaving rewinds faster, so a quick pass of the pointer never stutters.
const total = 1700;
// Timeline ms per real ms: the whole ink-to-seal turn runs in about 570ms.
const speed = 3;
const rewind = 1.6;
const reducedTotal = 220;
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
  });

  const render = React.useCallback(() => {
    const { tile, flood, wash, dilate, displace, blur, goo, scatter, gooGroup } = parts.current;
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
    const step = (now: number) => {
      const elapsed = Math.min(64, now - current.last);
      current.last = now;
      const length = current.reduced ? reducedTotal : total;
      current.time = Math.min(
        length,
        Math.max(
          0,
          current.time + (current.reduced ? 1 : speed) * (current.wanted ? elapsed : -elapsed * rewind),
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
      const wanted = current.hovered || current.focused;
      if (wanted === current.wanted && current.frame) return;
      current.wanted = wanted;
      if (wanted && current.time === 0 && tile) {
        cutMask();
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
      }
      if (!current.frame) run();
    },
    [cutMask, parts, run],
  );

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
