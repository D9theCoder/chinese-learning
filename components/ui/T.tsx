"use client";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { Params } from "@/lib/i18n";

/** Translates a literal English string; lets server components render localized text. */
export function T({ children, params }: { children: string; params?: Params }) {
  return <>{useT()(children, params)}</>;
}
