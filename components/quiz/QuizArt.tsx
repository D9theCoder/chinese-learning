"use client";
import { forwardRef, useId } from "react";
import type { QuizMode } from "@/lib/quiz/types";
import { cn } from "cn";
import { T } from "@/components/ui/T";

const finishBurstClass =
  "opacity-0 [animation:finish-burst_2.6s_var(--motion-ease-out)_infinite] motion-reduce:opacity-100";

const finishLanternOutClass =
  "[transform-origin:160px_0] [animation:lantern-sway_4s_ease-in-out_infinite_alternate]";

const finishSmokeClass =
  "[fill:none] [stroke:rgb(255_255_255_/_0.4)] [stroke-width:2] [stroke-linecap:round] [stroke-dasharray:60] [stroke-dashoffset:60] [animation:finish-smoke_2.7s_ease-out_infinite] motion-reduce:[stroke-dashoffset:0] motion-reduce:opacity-60";

const finishSwayClass =
  "[transform-origin:20px_0] [animation:lantern-sway_3s_ease-in-out_infinite_alternate]";

const flameBodyClass =
  "[transform-box:fill-box] [transform-origin:50%_100%] [transform:scale(0.55)] [transition:transform_360ms_var(--quiz-ease-spring)]";

const fuseBurntClass = "[fill:none] [stroke:var(--quiz-night)] [stroke-width:4] [stroke-linecap:round]";

const fuseCordClass =
  "[fill:none] [stroke:#c9b98f] [stroke-width:2.4] [stroke-linecap:round] [stroke-dasharray:2.5_1.2]";

const fuseNotchClass = "[stroke:rgb(255_255_255_/_0.25)] [stroke-width:1] [stroke-dasharray:2_2]";

const lanternGlowClass =
  "[fill:var(--quiz-glow)] [opacity:0.55] [mix-blend-mode:screen] [animation:lantern-flicker_2.6s_ease-in-out_infinite] [transition:opacity_500ms_ease]";

const lanternPaperClass = "[fill:var(--quiz-cinnabar)] [transition:fill_700ms_var(--motion-ease-out)]";

const lanternRibClass = "[fill:none] [stroke:var(--quiz-cinnabar-deep)] [stroke-width:1] opacity-70";

const lanternSmokeClass =
  "[fill:none] [stroke:rgb(255_255_255_/_0.5)] [stroke-width:1.4] [stroke-linecap:round] opacity-0";

const lanternTasselClass = "[fill:none] [stroke:var(--quiz-gold)] [stroke-width:1.4] [stroke-linecap:round]";

const quizFlameClass = "w-7.5 h-9.5 overflow-visible data-[level=3]:[--flame-scale:1.05]";

const quizFuseClass = "flex-[0_1_240px] min-w-0 h-auto [aspect-ratio:200_/_26] overflow-visible";

const quizLanternClass =
  "w-7.5 h-[45px] overflow-visible [transform-origin:50%_0] [animation:lantern-sway_3.2s_ease-in-out_infinite_alternate] data-[lit=false]:[animation:lantern-drop_700ms_var(--motion-ease-out)_both] max-[420px]:w-6.5 max-[420px]:h-[39px] md:w-8.5 md:h-[51px] [@media_(max-height:_760px)]:w-6 [@media_(max-height:_760px)]:h-9";

const quizSealClass =
  "absolute top-2.5 right-3 w-15.5 h-15.5 [transform:rotate(-9deg)] [animation:seal-stamp_460ms_var(--motion-ease-out)] pointer-events-none";

const sealGlyphClass = "[fill:var(--quiz-paper)] [font-size:32px] font-bold [font-family:var(--font-ui)]";

// Game illustrations. Interface controls keep their Lucide icons; these
// authored drawings carry the quiz's world: paper lanterns for health, a
// cinnabar seal for correct answers, a firecracker fuse for the speed bonus.
// Every drawing is decorative; state is always announced in text.

/** One health point. Changing `lit` plays the snuff or relight transition. */
export function Lantern({ lit, index }: { lit: boolean; index: number }) {
  return (
    <svg
      className={cn(quizLanternClass, "quiz-lantern")}
      data-lit={lit}
      viewBox="0 0 40 60"
      aria-hidden="true"
      style={{ animationDelay: `${index * -0.45}s` }}
    >
      <line x1="20" y1="0" x2="20" y2="7" className="[stroke:var(--quiz-gold-deep)] [stroke-width:1.4]" />
      <g className="lantern-body">
        <rect
          x="13"
          y="6"
          width="14"
          height="4"
          rx="1.2"
          className="[fill:var(--quiz-gold)] [transition:fill_600ms_ease] lantern-cap"
        />
        <ellipse cx="20" cy="26" rx="15" ry="16" className={cn(lanternPaperClass, "lantern-paper")} />
        <ellipse cx="20" cy="26" rx="8.5" ry="11.5" className={cn(lanternGlowClass, "lantern-glow")} />
        <ellipse cx="20" cy="26" rx="9.5" ry="16" className={cn(lanternRibClass, "lantern-rib")} />
        <ellipse cx="20" cy="26" rx="3.5" ry="16" className={cn(lanternRibClass, "lantern-rib")} />
        <rect
          x="14"
          y="41"
          width="12"
          height="3.5"
          rx="1.2"
          className="[fill:var(--quiz-gold)] [transition:fill_600ms_ease] lantern-cap"
        />
        <path
          d="M20 44.5v10M17.5 45.5l-1 8.5M22.5 45.5l1 8.5"
          className={cn(lanternTasselClass, "lantern-tassel")}
        />
      </g>
      <path d="M20 4c-3-3 2-5 0-8M23 3c2-3-1-4 1-7" className={cn(lanternSmokeClass, "lantern-smoke")} />
    </svg>
  );
}

/** The cinnabar seal stamped on a correct answer: 好, "good". */
export function SealStamp() {
  const texture = useId();
  return (
    <svg className={quizSealClass} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <filter id={texture} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.6" />
          <feComposite in="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#${texture})`}>
        <rect x="4" y="4" width="56" height="56" rx="7" className="[fill:var(--quiz-cinnabar)]" />
        <rect
          x="9"
          y="9"
          width="46"
          height="46"
          rx="4"
          className="[fill:none] [stroke:var(--quiz-paper)] [stroke-width:2]"
        />
        <text x="32" y="44" textAnchor="middle" className={sealGlyphClass} lang="zh-Hans">
          好
        </text>
      </g>
    </svg>
  );
}

/** Combo flame: an ember at ×1, a steady flame at ×2, a blaze at ×3. */
export function ComboFlame({ level }: { level: 1 | 2 | 3 }) {
  return (
    <svg
      className={cn(quizFlameClass, "quiz-flame")}
      data-level={level}
      viewBox="0 0 32 40"
      aria-hidden="true"
    >
      <g className={cn(flameBodyClass, "flame-body")}>
        <path
          className="[fill:#6f8584] [transition:fill_300ms_ease] flame-outer"
          d="M16 2c2 7 11 11 11 22a11 11 0 0 1-22 0c0-6 3-8 5-12 1 3 2 5 4 6-1-6 0-11 2-16z"
        />
        <path
          className="[fill:#a9c6c1] [transition:fill_300ms_ease] flame-inner"
          d="M16 17c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3 0-5 0-8z"
        />
      </g>
      <ellipse cx="16" cy="37.5" rx="8" ry="1.6" className="[fill:rgb(255_210_122_/_0.25)]" />
    </svg>
  );
}

/** Firecracker fuse for the speed bonus. The spark travels from the far
 * end toward the firecracker over `seconds`; pausing freezes it in place. */
export const BonusFuse = forwardRef<SVGSVGElement, { seconds: number; animate: boolean }>(function BonusFuse(
  { seconds, animate },
  ref,
) {
  const path = useId();
  const d = "M196 13C170 4 150 22 124 13S80 4 58 13 30 20 22 13";
  return (
    <svg ref={ref} className={quizFuseClass} viewBox="0 0 200 26" aria-hidden="true">
      <path id={path} d={d} className={fuseCordClass} pathLength={100} />
      <path
        d={d}
        className={fuseBurntClass}
        pathLength={100}
        strokeDasharray="100 100"
        strokeDashoffset={100}
      >
        {animate ? (
          <animate attributeName="stroke-dashoffset" from="100" to="0" dur={`${seconds}s`} fill="freeze" />
        ) : null}
      </path>
      <g className="fuse-cracker">
        <rect x="2" y="5" width="18" height="16" rx="3" />
        <path d="M5 5v16M17 5v16" />
      </g>
      <line x1="109" y1="5" x2="109" y2="21" className={fuseNotchClass} />
      <g className="fuse-spark" transform={animate ? undefined : "translate(196 13)"}>
        <circle r="3.4" />
        <path d="M0-7v3M0 4v3M-7 0h3M4 0h3M-5-5l2 2M3 3l2 2M-5 5l2-2M3-3l2-2" />
        {animate ? (
          <animateMotion dur={`${seconds}s`} fill="freeze" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
            <mpath href={`#${path}`} />
          </animateMotion>
        ) : null}
      </g>
    </svg>
  );
});

/** Small scene per game mode on the setup tiles; it plays while the tile is
 * hovered, focused, or selected. */
export function ModeArt({ mode }: { mode: QuizMode }) {
  return (
    <svg
      className="block w-full h-auto [aspect-ratio:120_/_72] quiz-mode-art"
      data-art={mode}
      viewBox="0 0 120 72"
      aria-hidden="true"
    >
      {mode === "flashcards" ? (
        <>
          {[-9, 9].map((fan) => (
            <rect
              key={fan}
              x="38"
              y="12"
              width="44"
              height="48"
              rx="5"
              className="art-card art-card-back art-fan"
              style={{ "--fan": `${fan}deg` } as React.CSSProperties}
            />
          ))}
          <g className="art-flip art-flip-front">
            <rect x="38" y="12" width="44" height="48" rx="5" className="art-card" />
            <path d="M60 17v38M43 36h34" className="art-guide" />
            <text x="60" y="45" textAnchor="middle" className="art-glyph" lang="zh-Hans">
              你
            </text>
          </g>
          <g className="art-flip art-flip-back">
            <rect x="38" y="12" width="44" height="48" rx="5" className="art-card" />
            <text x="60" y="35" textAnchor="middle" className="art-glyph art-glyph-pinyin">
              nǐ
            </text>
            <text x="60" y="50" textAnchor="middle" className="art-word">
              <T>you</T>
            </text>
            <g className="art-seal">
              <circle cx="75" cy="19" r="5" />
              <path d="M72.4 19l1.9 1.9 3.4-3.8" />
            </g>
          </g>
          {[
            "M19 20l1.2 2.8L23 24l-2.8 1.2L19 28l-1.2-2.8L15 24l2.8-1.2z",
            "M101 11.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z",
            "M100 45l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z",
          ].map((d, spark) => (
            <path key={d} d={d} className="art-spark" style={{ "--spark": spark } as React.CSSProperties} />
          ))}
        </>
      ) : null}
      {mode === "fill" ? (
        <>
          <rect x="45" y="37" width="30" height="30" rx="7" className="art-ring" />
          <path d="M12 68h96" className="art-rule" />
          <g className="art-hop" style={{ "--hop": 0 } as React.CSSProperties}>
            <rect x="18" y="40" width="24" height="24" rx="4" className="art-card" />
            <text x="30" y="58" textAnchor="middle" className="art-glyph art-glyph-small" lang="zh-Hans">
              你
            </text>
          </g>
          <rect x="49" y="41" width="22" height="22" rx="4" className="art-gap" />
          <g className="art-hop" style={{ "--hop": 1 } as React.CSSProperties}>
            <rect x="78" y="40" width="24" height="24" rx="4" className="art-card" />
            <text x="90" y="58" textAnchor="middle" className="art-glyph art-glyph-small" lang="zh-Hans">
              好
            </text>
          </g>
          <g className="art-ghost art-dim">
            <rect x="78" y="8" width="20" height="20" rx="4" />
            <text x="88" y="23" textAnchor="middle" className="art-glyph art-glyph-pick" lang="zh-Hans">
              呢
            </text>
          </g>
          <g className="art-drop">
            <rect x="50" y="8" width="20" height="20" rx="4" className="art-tile" />
            <text x="60" y="23" textAnchor="middle" className="art-glyph art-glyph-pick" lang="zh-Hans">
              很
            </text>
          </g>
          <g className="art-ghost art-reject">
            <rect x="22" y="8" width="20" height="20" rx="4" />
            <text x="32" y="23" textAnchor="middle" className="art-glyph art-glyph-pick" lang="zh-Hans">
              吗
            </text>
          </g>
          <g className="art-badge">
            <circle cx="72" cy="40" r="5.5" />
            <path d="M69.4 40l1.9 1.9 3.4-3.8" />
          </g>
        </>
      ) : null}
      {mode === "choice" ? (
        <>
          <rect x="12" y="14" width="32" height="44" rx="5" className="art-card" />
          <text x="28" y="45" textAnchor="middle" className="art-glyph" lang="zh-Hans">
            好
          </text>
          <g className="art-chip">
            <circle cx="44" cy="14" r="6" />
            <path d="M42 12.1a2 2 0 1 1 3.2 1.6c-.8.6-1.2 1-1.2 1.9M44 17.9h.01" />
          </g>
          {(["miss", "correct", "rest"] as const).map((role, index) => {
            const y = 10 + index * 19;
            return (
              <g key={role} className="art-option" data-role={role} data-correct={role === "correct"}>
                <rect x="54" y={y} width="54" height="14" rx="7" />
                <circle cx="63" cy={y + 7} r="3" />
                {role === "correct" ? <circle cx="63" cy={y + 7} r="1.5" className="art-dot" /> : null}
                <line x1="70" y1={y + 7} x2={70 + [26, 18, 22][index]} y2={y + 7} />
              </g>
            );
          })}
          <g className="art-seal">
            <circle cx="106" cy="29" r="5" />
            <path d="M103.4 29l1.9 1.9 3.4-3.8" />
          </g>
          {[
            "M114 36l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z",
            "M50 22.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z",
            "M49 44.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z",
          ].map((d, spark) => (
            <path key={d} d={d} className="art-spark" style={{ "--spark": spark } as React.CSSProperties} />
          ))}
          <g transform="translate(40 50)">
            <g className="art-cursor">
              <path d="M0 0v11.5l3.1-2.7 2.1 4.6 2-.9-2.1-4.5H9.2z" />
            </g>
          </g>
        </>
      ) : null}
      {mode === "listen" ? (
        <>
          <path d="M14 30h8l10-9v30l-10-9h-8z" className="art-speaker" />
          {[8, 18, 26, 14, 8].map((height, bar) => (
            <path
              key={bar}
              className="art-bar"
              style={{ "--bar": bar } as React.CSSProperties}
              d={`M${40 + bar * 6} ${36 - height / 2}v${height}`}
            />
          ))}
          <path d="M70 31a7 7 0 0 1 0 10" className="art-pulse" />
          {(["说", "听", "读"] as const).map((glyph, index) => {
            const y = 5 + index * 22;
            return (
              <g key={glyph} className={index === 1 ? "art-pickme" : "art-decoy"}>
                {index === 1 ? <rect x="78" y={y - 2} width="26" height="22" rx="6" className="art-halo" /> : null}
                <rect x="80" y={y} width="22" height="18" rx="4" className="art-card" />
                <text x="91" y={y + 14} textAnchor="middle" className="art-glyph art-glyph-pick" lang="zh-Hans">
                  {glyph}
                </text>
              </g>
            );
          })}
          <g className="art-seal">
            <circle cx="103" cy="26" r="5" />
            <path d="M100.4 26l1.9 1.9 3.4-3.8" />
          </g>
        </>
      ) : null}
      {mode === "match" ? (
        <>
          <circle cx="60" cy="10.5" r="8" className="art-glow" />
          <g className="art-lamp">
            <rect x="55" y="4.5" width="10" height="12" rx="5" className="art-lit" />
            <rect x="55" y="4.5" width="10" height="12" rx="5" className="art-lamp-line" />
            <path d="M60 0v4.5M57.5 4.5h5M57.5 16.5h5M60 16.5v3" className="art-lamp-line" />
          </g>
          {([["人", 8, null], ["水", 29, 0], ["火", 50, 1]] as const).map(([glyph, y, step]) => (
            <g
              key={glyph}
              className="art-pair"
              data-on={step === null ? "" : undefined}
              style={{ "--step": step ?? 0 } as React.CSSProperties}
            >
              <rect x="8" y={y} width="30" height="15" rx="4" className="art-card" />
              <text x="23" y={y + 12} textAnchor="middle" className="art-glyph art-glyph-tiny" lang="zh-Hans">
                {glyph}
              </text>
            </g>
          ))}
          {([["fire", 8, 1], ["man", 29, null], ["water", 50, 0]] as const).map(([word, y, step]) => (
            <g
              key={word}
              className="art-pair"
              data-on={step === null ? "" : undefined}
              style={{ "--step": step ?? 0 } as React.CSSProperties}
            >
              <rect x="82" y={y} width="30" height="15" rx="4" className="art-card" />
              <text x="97" y={y + 10.5} textAnchor="middle" className="art-word">
                {word}
              </text>
            </g>
          ))}
          <path pathLength="1" d="M38 36.5C58 36.5 62 15.5 82 15.5" className="art-try" />
          <path pathLength="1" d="M38 15.5C58 15.5 62 36.5 82 36.5" className="art-link" data-on="" />
          <path pathLength="1" d="M38 36.5C58 36.5 62 57.5 82 57.5" className="art-link" style={{ "--step": 0 } as React.CSSProperties} />
          <path pathLength="1" d="M38 57.5C60 57.5 60 15.5 82 15.5" className="art-link" style={{ "--step": 1 } as React.CSSProperties} />
          {([[38, 15.5, null], [82, 36.5, null], [38, 36.5, 0], [82, 57.5, 0], [38, 57.5, 1], [82, 15.5, 1]] as const).map(([cx, cy, step]) => (
            <circle
              key={`${cx}:${cy}`}
              cx={cx}
              cy={cy}
              r="2.5"
              className="art-node"
              data-on={step === null ? "" : undefined}
              style={{ "--step": step ?? 0 } as React.CSSProperties}
            />
          ))}
          {[
            "M47 4l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z",
            "M73 5.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z",
            "M60 60.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z",
          ].map((d, spark) => (
            <path key={d} d={d} className="art-spark" style={{ "--spark": spark } as React.CSSProperties} />
          ))}
        </>
      ) : null}
      {mode === "scramble" ? (
        <>
          {[10, 36, 62, 88].map((x) => (
            <rect key={x} x={x + 1} y="43" width="20" height="20" rx="3" className="art-gap" />
          ))}
          <path pathLength="1" d="M12 68.5c16-1.6 32 1.2 48 0s32-1.4 48 0" className="art-underline" />
          {([[10, "好", 52, -7, 2], [36, "你", -26, 6, 0], [62, "吗", 26, -4, 3], [88, "们", -52, 5, 1]] as const).map(
            ([x, glyph, dx, rot, order]) => (
              <g
                key={glyph}
                className="art-slide"
                style={{ "--dx": `${dx}px`, "--rot": `${rot}deg`, "--order": order } as React.CSSProperties}
              >
                <rect x={x} y="7" width="22" height="22" rx="4" className="art-tile" />
                <text x={x + 11} y="24" textAnchor="middle" className="art-glyph art-glyph-small" lang="zh-Hans">
                  {glyph}
                </text>
              </g>
            ),
          )}
          <g className="art-seal">
            <circle cx="110" cy="42" r="5" />
            <path d="M107.4 42l1.9 1.9 3.4-3.8" />
          </g>
          {[
            "M30 13l1.2 2.8L34 17l-2.8 1.2L30 21l-1.2-2.8L26 17l2.8-1.2z",
            "M62 9.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z",
            "M92 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z",
          ].map((d, spark) => (
            <path key={d} d={d} className="art-spark" style={{ "--spark": spark } as React.CSSProperties} />
          ))}
        </>
      ) : null}
      {mode === "tone" ? (
        <>
          <path d="M14 12h92M14 22h92M14 32h92M14 42h92" className="art-staff" />
          <path d="M16 26C30 26 38 42 52 42S86 30 104 12" className="art-contour" />
          <path pathLength="1" d="M16 26C30 26 38 42 52 42S86 30 104 12" className="art-trail" />
          {(["M5 4.5h10", "M5 9l10-5", "M5 5.5l4 4 6-6", "M5 4l10 5"] as const).map((d, tone) => (
            <g key={d} transform={`translate(${11 + tone * 26} 53)`}>
              <g className={tone === 2 ? "art-tone art-pickme" : "art-tone art-decoy"}>
                <rect width="20" height="13" rx="4" />
                <path d={d} />
              </g>
            </g>
          ))}
          <g className="art-rider">
            <circle cx="16" cy="26" r="8" className="art-rider-glow" />
            <rect x="12" y="21" width="8" height="10" rx="4" className="art-pitch" />
            <path d="M16 18.5V21M14 21h4M14 31h4M16 31v2.5" className="art-lamp-line" />
          </g>
          <g className="art-seal">
            <circle cx="83" cy="53" r="5" />
            <path d="M80.4 53l1.9 1.9 3.4-3.8" />
          </g>
          {[
            "M114 22l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z",
            "M91 3l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z",
            "M70 14l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z",
          ].map((d, spark) => (
            <path key={d} d={d} className="art-spark" style={{ "--spark": spark } as React.CSSProperties} />
          ))}
        </>
      ) : null}
      {mode === "speak" ? (
        <>
          <circle cx="25" cy="29" r="14" className="art-rec" />
          <g className="art-mic">
            <rect x="20" y="19" width="10" height="20" rx="5" className="art-speaker" />
            <path d="M22.5 27h5M22.5 31h5" className="art-grille" />
            <path d="M15 33v2a10 10 0 0 0 20 0v-2M25 45v7M19 52h12" className="art-stand" />
          </g>
          {[0, 1, 2].map((wave) => (
            <path
              key={wave}
              className="art-voice"
              style={{ "--wave": wave } as React.CSSProperties}
              d={`M${40 + wave * 6} ${30 - wave * 3}a${8 + wave * 4} ${8 + wave * 4} 0 0 1 0 ${12 + wave * 6}`}
            />
          ))}
          <rect x="62" y="11" width="48" height="50" rx="7" className="art-halo" />
          <rect x="64" y="13" width="44" height="46" rx="5" className="art-card" />
          <path d="M86 18v22" className="art-guide" />
          <path d="M68 54h14M90 54h14" className="art-slot" />
          {([["你", "nǐ", 75], ["好", "hǎo", 97]] as const).map(([glyph, syllable, x], said) => (
            <g key={glyph}>
              <text
                x={x}
                y="37"
                textAnchor="middle"
                className="art-glyph art-glyph-small art-said"
                lang="zh-Hans"
                style={{ "--said": said } as React.CSSProperties}
              >
                {glyph}
              </text>
              <text x={x} y="51" textAnchor="middle" className="art-word art-syll" data-said={said}>
                {syllable}
              </text>
            </g>
          ))}
          <g className="art-seal">
            <circle cx="106" cy="14" r="5" />
            <path d="M103.4 14l1.9 1.9 3.4-3.8" />
          </g>
          {[
            "M50 6l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z",
            "M116 32.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z",
            "M48 58.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z",
          ].map((d, spark) => (
            <path key={d} d={d} className="art-spark" style={{ "--spark": spark } as React.CSSProperties} />
          ))}
        </>
      ) : null}
    </svg>
  );
}

/** Finish scene: lanterns rise over fireworks, or the last one goes out. */
export function FinishScene({ outcome }: { outcome: "cleared" | "out" }) {
  if (outcome === "out")
    return (
      <svg
        className="w-[min(100%,_420px)] mt-0 -mb-2 mx-auto overflow-visible"
        data-outcome="out"
        viewBox="0 0 320 150"
        aria-hidden="true"
      >
        <g className={cn(finishLanternOutClass, "finish-lantern-out")}>
          <line
            x1="160"
            y1="0"
            x2="160"
            y2="40"
            className="[stroke:var(--quiz-gold-deep)] [stroke-width:1.4]"
          />
          <rect
            x="149"
            y="38"
            width="22"
            height="6"
            rx="2"
            className="[fill:var(--quiz-gold)] [transition:fill_600ms_ease] lantern-cap"
          />
          <ellipse cx="160" cy="72" rx="24" ry="27" className={cn(lanternPaperClass, "lantern-paper")} />
          <ellipse cx="160" cy="72" rx="15" ry="27" className={cn(lanternRibClass, "lantern-rib")} />
          <ellipse cx="160" cy="72" rx="6" ry="27" className={cn(lanternRibClass, "lantern-rib")} />
          <rect
            x="150"
            y="98"
            width="20"
            height="5"
            rx="2"
            className="[fill:var(--quiz-gold)] [transition:fill_600ms_ease] lantern-cap"
          />
          <path
            d="M160 103v18M156 104l-2 14M164 104l2 14"
            className={cn(lanternTasselClass, "lantern-tassel")}
          />
        </g>
        {[0, 1, 2].map((wisp) => (
          <path
            key={wisp}
            className={finishSmokeClass}
            style={{ animationDelay: `${wisp * 0.9}s` }}
            d={`M${154 + wisp * 6} 46c-8-10 8-16 0-26s6-14 0-22`}
          />
        ))}
      </svg>
    );
  return (
    <svg
      className="w-[min(100%,_420px)] mt-0 -mb-2 mx-auto overflow-visible"
      data-outcome="cleared"
      viewBox="0 0 320 150"
      aria-hidden="true"
    >
      {[
        { x: 70, y: 48, color: "gold", delay: 0.2 },
        { x: 250, y: 36, color: "mint", delay: 0.65 },
        { x: 196, y: 82, color: "cinnabar", delay: 1.1 },
      ].map((burst) => (
        <g
          key={burst.x}
          className={cn(finishBurstClass, "finish-burst")}
          data-color={burst.color}
          style={{ animationDelay: `${burst.delay}s`, transformOrigin: `${burst.x}px ${burst.y}px` }}
        >
          {Array.from({ length: 10 }, (_, ray) => {
            const angle = (ray / 10) * Math.PI * 2;
            return (
              <line
                key={ray}
                x1={burst.x + Math.cos(angle) * 9}
                y1={burst.y + Math.sin(angle) * 9}
                x2={burst.x + Math.cos(angle) * 24}
                y2={burst.y + Math.sin(angle) * 24}
              />
            );
          })}
        </g>
      ))}
      {[
        { x: 112, scale: 1, delay: 0 },
        { x: 160, scale: 1.25, delay: 0.25 },
        { x: 214, scale: 0.85, delay: 0.5 },
      ].map((lantern) => (
        <g
          key={lantern.x}
          className="[animation:finish-rise_2.2s_var(--motion-ease-out)_both]"
          style={{ animationDelay: `${lantern.delay}s` }}
        >
          <g
            transform={`translate(${lantern.x - 20 * lantern.scale} ${78 - 30 * lantern.scale}) scale(${lantern.scale})`}
          >
            <g className={finishSwayClass} style={{ animationDelay: `${lantern.delay * -3}s` }}>
              <rect
                x="13"
                y="6"
                width="14"
                height="4"
                rx="1.2"
                className="[fill:var(--quiz-gold)] [transition:fill_600ms_ease] lantern-cap"
              />
              <ellipse cx="20" cy="26" rx="15" ry="16" className={cn(lanternPaperClass, "lantern-paper")} />
              <ellipse cx="20" cy="26" rx="8.5" ry="11.5" className={cn(lanternGlowClass, "lantern-glow")} />
              <ellipse cx="20" cy="26" rx="9.5" ry="16" className={cn(lanternRibClass, "lantern-rib")} />
              <rect
                x="14"
                y="41"
                width="12"
                height="3.5"
                rx="1.2"
                className="[fill:var(--quiz-gold)] [transition:fill_600ms_ease] lantern-cap"
              />
              <path d="M20 44.5v8" className={cn(lanternTasselClass, "lantern-tassel")} />
            </g>
          </g>
        </g>
      ))}
    </svg>
  );
}

export function ComingSoonArt() {
  return (
    <svg className="block w-full h-auto [aspect-ratio:120_/_72] quiz-mode-art" data-art="soon" viewBox="0 0 120 72" aria-hidden="true">
      <rect x="22" y="10" width="76" height="52" rx="8" className="art-gap" />
      <circle cx="60" cy="36" r="13" className="art-soon-glow" />
      <text x="60" y="45" textAnchor="middle" className="art-glyph" lang="zh-Hans">
        新
      </text>
    </svg>
  );
}
