"use client";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/LanguageProvider";
import { currentTheme, readPreference, setPreference, subscribeTheme } from "@/lib/ui/theme";

// Four-point sparkles [x, y, size] and faint dust stars [x, y, r], kept clear of the moon.
const sparkles = [[11, 8, 2.6], [27, 4.5, 1.7], [55, 5, 1.8], [19, 17, 1.3]] as const;
const dust = [[5, 15, 0.45], [16, 3, 0.4], [33, 10, 0.5], [24, 11, 0.35], [61, 15, 0.45], [31, 18, 0.35]] as const;
// Day details: [x, y, scale] for the birds, and thin high wisps of cloud.
const birds = [[44, 9, 1], [50.5, 12.5, 0.75]] as const;
const wisps = ["M34 7.2q7-1.1 14 0", "M41 4.2q3.5-.6 7 0", "M44 16.6q6-.9 12 0"] as const;
const sparklePath = "M0-1C.1-.18.18-.1 1 0 .18.1.1.18 0 1-.1.18-.18.1-1 0-.18-.1-.1-.18 0-1Z";
const frontCloud = [[4, 33, 7], [14, 30, 8], [25, 34, 7], [36, 31, 8], [48, 34, 7], [60, 31, 8]] as const;
const backCloud = [[0, 28, 6], [10, 26, 6], [21, 29, 6], [32, 26, 7], [44, 29, 6], [56, 26, 7]] as const;

/** Light/dark switch drawn as a window onto the sky: the sun and moon share
 * one horizontal track, so a switch pans the sun out one side as the moon
 * glides in from the other (and back). The scene's motion and colors live in
 * app/styles/theme.css, keyed on <html data-theme>. */
export function ThemeToggle() {
  const t = useT();
  const id = useId().replace(/:/g, "");
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => "light" as const);
  // Clouds drift only on a real switch, not when the first paint resolves the theme.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const dark = theme === "dark";
  // A shooting star crosses once per switch into night, never on first paint.
  const [meteor, setMeteor] = useState(0);
  const previous = useRef(theme);
  useEffect(() => {
    if (ready && dark && previous.current !== "dark") setMeteor((count) => count + 1);
    previous.current = theme;
  }, [ready, dark, theme]);
  return (
    <Button type="button" variant="ghost" className="theme-toggle" aria-pressed={dark} aria-label={t("Dark theme")}
      title={dark ? t("Switch to light theme") : t("Switch to dark theme")}
      onClick={() => {
        const next = dark ? "light" : "dark";
        // Choosing the device's own setting returns to following the device.
        const system = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
        setPreference(readPreference() !== "system" && next === system ? "system" : next);
      }}>
      <svg className="sky" viewBox="0 0 64 36" aria-hidden="true" focusable="false" data-ready={ready || undefined}>
        <defs>
          <clipPath id={`${id}-window`}><rect width="64" height="36" rx="18" /></clipPath>
          <linearGradient id={`${id}-day`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8fd0dc" />
            <stop offset="1" stopColor="#dcf2ee" />
          </linearGradient>
          <linearGradient id={`${id}-night`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#051a21" />
            <stop offset="1" stopColor="#174d55" />
          </linearGradient>
          <radialGradient id={`${id}-glow`}>
            <stop offset="0" stopColor="#fff4c9" stopOpacity="0.85" />
            <stop offset="1" stopColor="#fff4c9" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-warmth`}>
            <stop offset="0" stopColor="#fff1bf" stopOpacity="0.8" />
            <stop offset="0.45" stopColor="#ffeab0" stopOpacity="0.3" />
            <stop offset="1" stopColor="#ffeab0" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}-wisp`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${id}-sun`} cx="0.38" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#ffe28a" />
            <stop offset="1" stopColor="#ffc04a" />
          </radialGradient>
          <linearGradient id={`${id}-tail`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff7d6" stopOpacity="0" />
            <stop offset="1" stopColor="#fff7d6" stopOpacity="0.95" />
          </linearGradient>
          <mask id={`${id}-crescent`}>
            <circle r="8" fill="#fff" />
            <circle cx="4.2" cy="-3.2" r="6.8" fill="#000" />
          </mask>
        </defs>
        <g clipPath={`url(#${id}-window)`}>
          <rect className="sky-day" width="64" height="36" fill={`url(#${id}-day)`} />
          <rect className="sky-night" width="64" height="36" fill={`url(#${id}-night)`} />
          <g className="sky-stars">
            {dust.map(([cx, cy, r], index) => (
              <circle key={index} className="sky-dust" cx={cx} cy={cy} r={r} style={{ "--star": index } as React.CSSProperties} />
            ))}
            {sparkles.map(([x, y, size], index) => (
              <g key={index} transform={`translate(${x} ${y}) scale(${size})`}>
                <g className="sky-sparkle" style={{ "--star": index } as React.CSSProperties}>
                  <circle r="1.5" fill={`url(#${id}-glow)`} />
                  <path d={sparklePath} />
                </g>
              </g>
            ))}
          </g>
          {meteor > 0 && dark && (
            <path key={meteor} className="sky-meteor" d="M33 1.5 L15 9" stroke={`url(#${id}-tail)`} pathLength={1} />
          )}
          <g className="sky-dayscape">
            {wisps.map((d, index) => (
              <path key={index} className="sky-wisp" d={d} stroke={`url(#${id}-wisp)`} style={{ "--wisp": index } as React.CSSProperties} />
            ))}
            {birds.map(([x, y, size], index) => (
              <g key={index} transform={`translate(${x} ${y}) scale(${size})`}>
                <g className="sky-bird" style={{ "--bird": index } as React.CSSProperties}>
                  <path d="M-2.2 0.2Q-1.1-1.3 0 0.1Q1.1-1.3 2.2 0.2" />
                </g>
              </g>
            ))}
          </g>
          <g className="sky-sun">
            <circle r="24" fill={`url(#${id}-warmth)`} />
            <g className="sky-sun-rays">
              {Array.from({ length: 12 }, (_, index) => (
                <path key={index} d={index % 2 ? "M-.5-9.6 0-12.2.5-9.6Z" : "M-.7-9.6 0-13.8.7-9.6Z"} transform={`rotate(${index * 30})`} />
              ))}
            </g>
            <circle className="sky-sun-halo" r="10" />
            <circle className="sky-sun-disc" r="7.5" fill={`url(#${id}-sun)`} />
          </g>
          <g className="sky-moon">
            <g mask={`url(#${id}-crescent)`}>
              <circle className="sky-moon-disc" r="8" />
              <circle className="sky-moon-crater" cx="-3.6" cy="2.4" r="1.5" />
              <circle className="sky-moon-crater" cx="-1" cy="5.2" r="0.9" />
              <circle className="sky-moon-crater" cx="-5.4" cy="-1.6" r="0.7" />
            </g>
          </g>
          <g className="sky-cloud sky-cloud-back">
            {backCloud.map(([cx, cy, r], index) => <circle key={index} cx={cx} cy={cy} r={r} />)}
          </g>
          <g className="sky-cloud sky-cloud-front">
            {frontCloud.map(([cx, cy, r], index) => <circle key={index} cx={cx} cy={cy} r={r} />)}
          </g>
        </g>
        <rect className="sky-frame" x="0.5" y="0.5" width="63" height="35" rx="17.5" />
      </svg>
    </Button>
  );
}
