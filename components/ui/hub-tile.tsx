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
  className,
}: HubTileProps) {
  const id = React.useId().replace(/:/g, "");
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
  });
  const width = glyph.brush.length * 1000;
  const handlers = useInkCarve(parts);
  const brushRef = React.useRef<SVGGElement>(null);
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

  const setTile = React.useCallback((node: HTMLElement | null) => {
    parts.current.tile = node;
  }, []);
  const words = (
    <>
      <span className="hub-title">
        <span className="hub-icon">{icon}</span>
        {title}
        <ChevronRight className="hub-chevron" aria-hidden="true" />
      </span>
      <span className="hub-description">{description}</span>
      {detail ? <span className="hub-detail">{detail}</span> : null}
    </>
  );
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
          <circle
            className="hub-flood-wash"
            r={0}
            ref={(node) => {
              parts.current.wash = node;
            }}
          />
          <circle
            className="hub-flood-ink"
            r={0}
            ref={(node) => {
              parts.current.flood = node;
            }}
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
              ref={(node) => {
                parts.current.dilate = node;
              }}
            />
            <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves={2} seed={3} result="grain" />
            <feDisplacementMap
              in="swell"
              in2="grain"
              scale={0}
              xChannelSelector="R"
              yChannelSelector="B"
              result="run"
              ref={(node) => {
                parts.current.displace = node;
              }}
            />
            <feGaussianBlur
              in="run"
              stdDeviation={0}
              ref={(node) => {
                parts.current.blur = node;
              }}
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
              ref={(node) => {
                parts.current.scatter = node;
              }}
            />
            <feGaussianBlur
              in="scattered"
              stdDeviation={0}
              result="soft"
              ref={(node) => {
                parts.current.goo = node;
              }}
            />
            <feColorMatrix in="soft" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" />
          </filter>
        </defs>
        <g className="hub-brush" ref={brushRef} filter={`url(#${id}-bleed)`}>
          {glyph.brush.map((d, index) => (
            <path key={index} d={d} />
          ))}
        </g>
        <g
          className="hub-seal"
          ref={(node) => {
            parts.current.gooGroup = node;
          }}
          data-gather={`url(#${id}-gather)`}
        >
          <g
            ref={(node) => {
              sealRef.current = node;
              parts.current.seal = node;
            }}
          >
            {glyph.seal.map((d, index) => (
              <path key={index} d={d} />
            ))}
          </g>
        </g>
      </svg>
      {words}
      <span className="hub-ink-copy" aria-hidden="true">
        {words}
      </span>
    </>
  );
  const shared = {
    href,
    ref: setTile,
    className: ["hub-tile", className].filter(Boolean).join(" "),
    "data-attention": attention ? "" : undefined,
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
