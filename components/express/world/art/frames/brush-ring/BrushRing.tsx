import { useId, type ComponentProps } from "react";
import { cn } from "cn";
import { BODY, BRUSH_RING_VIEWBOX, centreline, SEAL, SHADE, SHINE, TAIL, sealFontSize, sealOutline, sealText } from "./geometry";

const OUTLINE = sealOutline();
/** The mask's brush: wide enough to cover the stroke and its spiral, from just before it lands. */
const REVEAL = centreline(185, 4, 3);
const GLINT = centreline(183);

/**
 * The brush ring that holds the current planet on the star chart: a gold ink
 * stroke and a cinnabar seal with the planet's HSK level (一级). Decorative:
 * the planet's name and status are text beside it. Stack it over the planet
 * in a square wrapper (`absolute inset-0`, planet centred at `w-[46%]`).
 * Motion lives in `brush-ring.css`; at rest the whole stroke and seal show.
 */
export function BrushRing({ level, className, ...props }: { level: number } & Omit<ComponentProps<"svg">, "children">) {
  const mask = `brush-ring-${useId().replace(/[^\w-]/g, "")}`;
  const seal = sealText(level);
  return (
    <svg
      viewBox={BRUSH_RING_VIEWBOX}
      data-frame-art="brush-ring"
      aria-hidden="true"
      focusable="false"
      className={cn("brush-ring", className)}
      {...props}
    >
      <defs>
        <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="400">
          <path data-part="reveal" d={REVEAL} pathLength={1} fill="none" stroke="#fff" strokeWidth={44} strokeDasharray="1 1" />
        </mask>
      </defs>
      <g data-part="frame" mask={`url(#${mask})`}>
        <g data-part="stroke">
          <path d={BODY} fill="#e3b54f" />
          <path d={SHADE} fill="#b4872a" opacity={0.55} />
          <path d={SHINE} fill="#ffd27a" opacity={0.9} />
        </g>
        <g data-part="tail" fill="#e3b54f">
          {TAIL.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <path
          data-part="glint"
          d={GLINT}
          pathLength={1}
          fill="none"
          stroke="#f4f4f0"
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeDasharray="0.05 1"
          opacity={0}
        />
      </g>
      {seal ? (
        <g transform={`translate(${SEAL.x} ${SEAL.y}) rotate(${SEAL.rotate})`}>
          <g data-part="seal">
            <path d={OUTLINE} fill="#c8423b" />
            <g data-part="seal-mark" lang="zh-Hans" fill="#f4f4f0" fontSize={sealFontSize(seal.length)} textAnchor="middle" dominantBaseline="central">
              {seal.map((character, i) => (
                // One column, top to bottom, centred on the seal; +0.5 sits it a hair low, where Kai looks centred.
                <text key={i} y={(i - (seal.length - 1) / 2) * sealFontSize(seal.length) * 1.17 + 0.5}>
                  {character}
                </text>
              ))}
            </g>
          </g>
        </g>
      ) : null}
    </svg>
  );
}
