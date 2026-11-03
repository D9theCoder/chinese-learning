"use client";
import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { NightPanel } from "@/components/ui/night-panel";
import { useInkCarve, type InkCarveParts } from "@/components/ui/ink-carve";

/** Baked outlines of one two-character mark; see hub-glyphs.generated.ts. */
export type HubGlyph = {
  /** The simplified mark, as written on the tile. */
  text: string;
  /** The Shuowen headword forms the seal outlines depict. */
  traditional: string;
  /** Running-script outlines, one path per character, 1000-unit cells. */
  brush: readonly string[];
  /** Small-seal outlines, one path per character, 1000-unit cells. */
  seal: readonly string[];
};

type HubTileProps = {
  href: string;
  title: string;
  description: React.ReactNode;
  detail?: string;
  icon: React.ReactNode;
  /** Decorative calligraphic mark; the link is named by `title`. */
  glyph: HubGlyph;
  featured?: boolean;
  /** Lights the mark gold when something here is waiting for the learner. */
  attention?: boolean;
  className?: string;
};

const chipShape = "M0 -14L11 6L-10 9Z";

/** One door into a section. At rest the mark is written with a brush; hovered
 * or focused, ink floods the tile from the pointer, the brush bleeds away and
 * the same word is carved in its small-seal form. */
function HubTile({ href, title, description, detail, icon, glyph, featured = false, attention = false, className }: HubTileProps) {
  const id = React.useId().replace(/:/g, "");
  const parts = React.useRef<InkCarveParts>({ tile: null, flood: null, wash: null, dilate: null, displace: null, blur: null, chips: [] });
  const width = glyph.brush.length * 1000;
  // Each seal contour is traced on its own, left to right across the word.
  const contours = React.useMemo(() => glyph.seal
    .flatMap((d) => d.split(/(?=M)/))
    .map((d) => ({ d, x: Number(/^M(-?\d+)/.exec(d)?.[1] ?? 0) }))
    .sort((a, b) => a.x - b.x), [glyph.seal]);
  const chips = React.useMemo(() => chipPaths(glyph, contours), [glyph, contours]);
  const handlers = useInkCarve(parts, chips);

  const setTile = React.useCallback((node: HTMLElement | null) => { parts.current.tile = node; }, []);
  const body = (
    <>
      <svg className="hub-flood" aria-hidden="true" focusable="false">
        <defs>
          <filter id={`${id}-edge`} x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={3} seed={7} />
            <feDisplacementMap in="SourceGraphic" scale={26} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
        <g filter={`url(#${id}-edge)`}>
          <circle className="hub-flood-wash" r={0} ref={(node) => { parts.current.wash = node; }} />
          <circle className="hub-flood-ink" r={0} ref={(node) => { parts.current.flood = node; }} />
        </g>
      </svg>
      <svg className="hub-mark" viewBox={`0 0 ${width} 1000`} aria-hidden="true" focusable="false">
        <defs>
          <filter id={`${id}-bleed`} x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
            <feMorphology in="SourceGraphic" operator="dilate" radius={0} result="swell" ref={(node) => { parts.current.dilate = node; }} />
            <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves={2} seed={3} result="grain" />
            <feDisplacementMap in="swell" in2="grain" scale={0} xChannelSelector="R" yChannelSelector="B" result="run"
              ref={(node) => { parts.current.displace = node; }} />
            <feGaussianBlur in="run" stdDeviation={0} ref={(node) => { parts.current.blur = node; }} />
          </filter>
          <clipPath id={`${id}-seal`}>{glyph.seal.map((d, index) => <path key={index} d={d} />)}</clipPath>
          <linearGradient id={`${id}-gleam`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="hub-brush" filter={`url(#${id}-bleed)`}>
          {glyph.brush.map((d, index) => <path key={index} d={d} />)}
        </g>
        <g className="hub-seal">
          <g className="hub-seal-fill">{glyph.seal.map((d, index) => <path key={index} d={d} />)}</g>
          <g className="hub-seal-trace">
            {contours.map((contour, index) => (
              <path key={index} d={contour.d} pathLength={1}
                style={{ "--order": contours.length > 1 ? index / (contours.length - 1) : 0 } as React.CSSProperties} />
            ))}
          </g>
          <g clipPath={`url(#${id}-seal)`}>
            <rect className="hub-seal-gleam" x={-600} y={-200} width={500} height={1400} fill={`url(#${id}-gleam)`} />
          </g>
        </g>
        <g className="hub-chips">
          {chips.map((_, index) => (
            <path key={index} d={chipShape} opacity={0} ref={(node) => { if (node) parts.current.chips[index] = node; }} />
          ))}
        </g>
      </svg>
      <span className="hub-title"><span className="hub-icon">{icon}</span>{title}<ChevronRight className="hub-chevron" aria-hidden="true" /></span>
      <span className="hub-description">{description}</span>
      {detail ? <span className="hub-detail">{detail}</span> : null}
    </>
  );
  const shared = {
    href,
    ref: setTile,
    className: ["hub-tile", className].filter(Boolean).join(" "),
    "data-attention": attention ? "" : undefined,
    ...handlers,
  };
  return featured
    ? <NightPanel as={Link} {...shared} data-featured="">{body}</NightPanel>
    : <Link {...shared}>{body}</Link>;
}

/** Stone chips thrown off where the carve is cutting; deterministic per mark.
 * A contour starts cutting at carve progress `order * 0.6` (see ui.css), and
 * the carve spans 380–1180ms of the 1700ms timeline (see ink-carve.ts). */
function chipPaths(glyph: HubGlyph, contours: readonly { d: string }[]) {
  let state = [...glyph.text].reduce((hash, character) => Math.imul(hash ^ character.codePointAt(0)!, 16777619), 2166136261) >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const starts = contours.flatMap((contour, index) => {
    const match = /^M(-?\d+) (-?\d+)/.exec(contour.d);
    return match ? [{ x: Number(match[1]), y: Number(match[2]), order: contours.length > 1 ? index / (contours.length - 1) : 0 }] : [];
  });
  if (!starts.length) return [];
  return Array.from({ length: 26 }, () => {
    const { x, y, order } = starts[Math.floor(random() * starts.length)];
    const angle = -Math.PI / 2 + (random() - 0.5) * Math.PI * 1.4;
    const speed = 260 + random() * 520;
    return {
      x, y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      spin: (random() - 0.5) * 720,
      size: 1.6 + random() * 2.6,
      start: (380 + order * 0.6 * 800 + 60 + random() * 80) / 1700,
    };
  });
}

export { HubTile };
