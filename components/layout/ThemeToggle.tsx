"use client";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { currentTheme, readPreference, setPreference, subscribeTheme } from "@/lib/ui/theme";

const stars = [[11, 9, 1.1], [24, 5, 0.8], [33, 12, 0.9], [52, 7, 1.2], [58, 17, 0.8]] as const;
const frontCloud = [[4, 33, 7], [14, 30, 8], [25, 34, 7], [36, 31, 8], [48, 34, 7], [60, 31, 8]] as const;
const backCloud = [[0, 28, 6], [10, 26, 6], [21, 29, 6], [32, 26, 7], [44, 29, 6], [56, 26, 7]] as const;

/** Light/dark switch drawn as a window onto the sky: the sun sinks through
 * the clouds and the moon rises behind it (and back). The scene's motion and
 * colors live in app/styles/theme.css, keyed on <html data-theme>. */
export function ThemeToggle() {
  const id = useId().replace(/:/g, "");
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => "light" as const);
  // Clouds drift only on a real switch, not when the first paint resolves the theme.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const dark = theme === "dark";
  return (
    <Button type="button" variant="ghost" className="theme-toggle" aria-pressed={dark} aria-label="Dark theme"
      title={dark ? "Switch to light theme" : "Switch to dark theme"}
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
          <mask id={`${id}-crescent`}>
            <circle r="8" fill="#fff" />
            <circle cx="4.2" cy="-3.2" r="6.8" fill="#000" />
          </mask>
        </defs>
        <g clipPath={`url(#${id}-window)`}>
          <rect className="sky-day" width="64" height="36" fill={`url(#${id}-day)`} />
          <rect className="sky-night" width="64" height="36" fill={`url(#${id}-night)`} />
          <g className="sky-stars">
            {stars.map(([cx, cy, r], index) => (
              <circle key={index} cx={cx} cy={cy} r={r} style={{ "--star": index } as React.CSSProperties} />
            ))}
          </g>
          <g className="sky-sun">
            <circle className="sky-sun-halo" r="11.5" />
            <circle className="sky-sun-disc" r="7.5" />
          </g>
          <g className="sky-moon">
            <circle r="8" mask={`url(#${id}-crescent)`} />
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
