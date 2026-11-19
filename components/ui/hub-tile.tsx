"use client";
import * as React from "react";
import Link from "next/link";
import { ChevronRightIcon } from "@/components/icons";
import { NightPanel } from "@/components/ui/night-panel";
import { useInkCarve, type InkCarveParts } from "@/components/ui/ink-carve";
import type { CardArea } from "@/components/ui/list-card";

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
  description?: React.ReactNode;
  detail?: string;
  icon?: React.ReactNode;
  /** Decorative calligraphic mark; the link is named by `title`. */
  glyph: HubGlyph;
  featured?: boolean;
  /** Lights the mark gold when something here is waiting for the learner. */
  attention?: boolean;
  /** Optional area accent for paper copybook tiles. */
  area?: CardArea;
  className?: string;
};

/** The nodes an ink-carve timeline drives, and a ref callback for the surface. */
export function useInkParts() {
  const parts = React.useRef<InkCarveParts>({
    tile: null,
    flood: null,
    wash: null,
    dilate: null,
    displace: null,
    blur: null,
    goo: null,
    scatter: null,
    gooGroup: null,
    seal: null,
    brush: null,
  });
  const setSurface = React.useCallback((node: HTMLElement | null) => {
    parts.current.tile = node;
  }, []);
  const bind = React.useCallback(
    <K extends Exclude<keyof InkCarveParts, "tile">>(key: K) =>
      (node: InkCarveParts[K]) => {
        parts.current[key] = node;
      },
    [],
  );
  return { parts, setSurface, bind };
}

/** The flood and the two-script mark that `useInkCarve` animates. Place it
 * first inside a positioned, isolated surface that carries the hover handlers. */
export function InkLayers({ glyph, bind }: { glyph: HubGlyph; bind: ReturnType<typeof useInkParts>["bind"] }) {
  const id = React.useId().replace(/:/g, "");
  const width = glyph.brush.length * 1000;
  const brushRef = React.useRef<SVGGElement | null>(null);
  const sealRef = React.useRef<SVGGElement | null>(null);

  // The seal lands exactly over the brush: same centre, same extent, so the
  // morph reads as one word changing script rather than two words swapping.
  React.useLayoutEffect(() => {
    const brush = brushRef.current?.getBBox();
    const seal = sealRef.current?.getBBox();
    if (!brush || !seal || !seal.width || !seal.height || !sealRef.current) return;
    const scale = Math.min(brush.width / seal.width, brush.height / seal.height);
    const dx = brush.x + brush.width / 2 - (seal.x + seal.width / 2) * scale;
    const dy = brush.y + brush.height / 2 - (seal.y + seal.height / 2) * scale;
    sealRef.current.setAttribute(
      "transform",
      `translate(${dx.toFixed(1)} ${dy.toFixed(1)}) scale(${scale.toFixed(4)})`,
    );
  }, [glyph]);

  return (
    <>
      <svg className="hub-flood" aria-hidden="true" focusable="false">
        <defs>
          <filter id={`${id}-edge`} x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={3} seed={7} />
            <feDisplacementMap in="SourceGraphic" scale={26} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
        <g filter={`url(#${id}-edge)`}>
          <circle
            className="hub-flood-wash"
            r={0}
            ref={bind("wash")}
          />
          <circle
            className="hub-flood-ink"
            r={0}
            ref={bind("flood")}
          />
        </g>
      </svg>
      <svg className="hub-mark" viewBox={`0 0 ${width} 1000`} aria-hidden="true" focusable="false">
        <defs>
          <filter
            id={`${id}-bleed`}
            x="-30%"
            y="-30%"
            width="160%"
            height="160%"
            colorInterpolationFilters="sRGB"
          >
            <feMorphology
              in="SourceGraphic"
              operator="dilate"
              radius={0}
              result="swell"
              ref={bind("dilate")}
            />
            <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves={2} seed={3} result="grain" />
            <feDisplacementMap
              in="swell"
              in2="grain"
              scale={0}
              xChannelSelector="R"
              yChannelSelector="B"
              result="run"
              ref={bind("displace")}
            />
            <feGaussianBlur
              in="run"
              stdDeviation={0}
              ref={bind("blur")}
            />
          </filter>
          <filter
            id={`${id}-gather`}
            x="-80%"
            y="-80%"
            width="260%"
            height="260%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves={2} seed={11} result="drift" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="drift"
              scale={0}
              xChannelSelector="R"
              yChannelSelector="G"
              result="scattered"
              ref={bind("scatter")}
            />
            <feGaussianBlur
              in="scattered"
              stdDeviation={0}
              result="soft"
              ref={bind("goo")}
            />
            <feColorMatrix in="soft" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" />
          </filter>
        </defs>
        <g
          className="hub-brush"
          ref={(node) => {
            brushRef.current = node;
            bind("brush")(node);
          }}
          filter={`url(#${id}-bleed)`}
        >
          {glyph.brush.map((d, index) => (
            <path key={index} d={d} />
          ))}
        </g>
        <g
          className="hub-seal"
          ref={bind("gooGroup")}
          data-gather={`url(#${id}-gather)`}
        >
          <g
            ref={(node) => {
              sealRef.current = node;
              bind("seal")(node);
            }}
          >
            {glyph.seal.map((d, index) => (
              <path key={index} d={d} />
            ))}
          </g>
        </g>
      </svg>
    </>
  );
}

/** One door into a section. At rest the mark is written with a brush; hovered
 * or focused, ink floods the tile from the pointer, the brush bleeds away and
 * scatters into the ink, which gathers into the same word in its small-seal form. */
function HubTile({
  href,
  title,
  description,
  detail,
  icon,
  glyph,
  featured = false,
  attention = false,
  area,
  className,
}: HubTileProps) {
  const { parts, setSurface: setTile, bind } = useInkParts();
  const handlers = useInkCarve(parts);
  const words = (
    <>
      <span className="hub-title">
        {icon ? <span className="hub-icon">{icon}</span> : null}
        {title}
        <ChevronRightIcon className="hub-chevron" aria-hidden="true" />
      </span>
      {description ? <span className="hub-description">{description}</span> : null}
      {detail ? <span className="hub-detail">{detail}</span> : null}
    </>
  );
  const body = (
    <>
      <InkLayers glyph={glyph} bind={bind} />
      {words}
      <span className="hub-ink-copy" aria-hidden="true">
        {words}
      </span>
    </>
  );
  const shared = {
    href,
    ref: setTile,
    className: [
      "hub-tile",
      !featured ? "focus-visible:[outline:3px_solid_var(--focus)]! focus-visible:outline-offset-4!" : "",
      className,
    ]
      .filter(Boolean)
      .join(" "),
    "data-attention": attention ? "" : undefined,
    "data-area": area,
    ...handlers,
  };
  return featured ? (
    <NightPanel as={Link} {...shared} data-featured="">
      {body}
    </NightPanel>
  ) : (
    <Link {...shared}>{body}</Link>
  );
}

export { HubTile };
