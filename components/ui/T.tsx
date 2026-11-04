"use client";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { Params } from "@/lib/i18n";

/** Translates a literal English string; lets server components render localized text. `strong` renders **marked** text with that class. `translate` names params that are English labels to translate first. */
export function T({ children, params, translate, strong }: { children: string; params?: Params; translate?: readonly string[]; strong?: string }) {
  const t = useT();
  // Params named in `translate` are themselves English labels, translated before substitution.
  const resolved = params && translate
    ? Object.fromEntries(Object.entries(params).map(([name, value]) => [name, translate.includes(name) ? t(String(value)) : value]))
    : params;
  const text = t(children, resolved);
  if (strong === undefined) return <>{text}</>;
  // `**emphasis**` in the (translated) text renders as <strong className={strong}>.
  return <>{text.split("**").map((part, index) => (index % 2 ? <strong key={index} className={strong}>{part}</strong> : part))}</>;
}
