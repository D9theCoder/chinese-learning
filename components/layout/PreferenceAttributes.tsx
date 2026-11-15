"use client";
import { useEffect } from "react";
import { useAppPreferences } from "@/lib/storage/preferences";

/**
 * Mirrors app-wide display preferences onto <html> so CSS can honour them
 * everywhere: `data-celebrations` (full, subtle, off) gates confetti and icon
 * gestures, and `data-tone-colors="off"` prints pinyin in plain ink.
 */
export function PreferenceAttributes() {
  const preferences = useAppPreferences();
  const celebrations = preferences?.celebrations;
  const toneColors = preferences?.toneColors;
  useEffect(() => {
    const root = document.documentElement;
    if (celebrations) root.dataset.celebrations = celebrations;
    if (toneColors === false) root.dataset.toneColors = "off";
    else delete root.dataset.toneColors;
  }, [celebrations, toneColors]);
  return null;
}
