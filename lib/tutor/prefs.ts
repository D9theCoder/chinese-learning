import { efforts, type Effort } from "./types";

/** Per-device tutor conveniences (window placement, last model, effort).
 * Nothing here is a learner record, so localStorage is enough; every access
 * tolerates blocked storage. */
export type PanelMode = "float" | "dock";
export type PanelRect = { x: number; y: number; width: number; height: number };
export type TutorPrefs = {
  providerId?: string;
  model?: string;
  effort: Effort;
  mode: PanelMode;
  rect?: PanelRect;
  launcher: boolean;
  shareContext: boolean;
  dictation: "zh-CN" | "en-US" | "id-ID";
};

export const tutorPrefsKey = "chinese-learning:tutor";
export const defaultPrefs: TutorPrefs = {
  effort: "auto",
  mode: "float",
  launcher: true,
  shareContext: true,
  dictation: "zh-CN",
};

const listeners = new Set<() => void>();
let cache: { raw: string | null; value: TutorPrefs } | null = null;

export function parsePrefs(raw: string | null): TutorPrefs {
  if (!raw) return defaultPrefs;
  try {
    const value = JSON.parse(raw) as Partial<TutorPrefs>;
    const rect = value.rect;
    return {
      providerId: typeof value.providerId === "string" ? value.providerId : undefined,
      model: typeof value.model === "string" ? value.model : undefined,
      effort: efforts.includes(value.effort as Effort) ? (value.effort as Effort) : defaultPrefs.effort,
      mode: value.mode === "dock" ? "dock" : "float",
      rect:
        rect && [rect.x, rect.y, rect.width, rect.height].every((n) => typeof n === "number" && Number.isFinite(n))
          ? rect
          : undefined,
      launcher: value.launcher !== false,
      shareContext: value.shareContext !== false,
      dictation: value.dictation === "en-US" || value.dictation === "id-ID" ? value.dictation : "zh-CN",
    };
  } catch {
    return defaultPrefs;
  }
}

export function readPrefs(): TutorPrefs {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(tutorPrefsKey);
  } catch {
    raw = null;
  }
  if (cache && cache.raw === raw) return cache.value;
  cache = { raw, value: parsePrefs(raw) };
  return cache.value;
}

export function writePrefs(patch: Partial<TutorPrefs>) {
  const next = { ...readPrefs(), ...patch };
  const raw = JSON.stringify(next);
  try {
    localStorage.setItem(tutorPrefsKey, raw);
    cache = { raw, value: next };
  } catch {
    cache = { raw: cache?.raw ?? null, value: next };
  }
  listeners.forEach((listener) => listener());
}

export function subscribePrefs(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === tutorPrefsKey) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Keeps a floating panel inside the viewport after a resize or drag. */
export function clampRect(rect: PanelRect, viewport: { width: number; height: number }, margin = 12): PanelRect {
  const width = Math.min(Math.max(rect.width, 340), viewport.width - margin * 2);
  const height = Math.min(Math.max(rect.height, 420), viewport.height - margin * 2);
  return {
    width,
    height,
    x: Math.min(Math.max(rect.x, margin), viewport.width - width - margin),
    y: Math.min(Math.max(rect.y, margin), viewport.height - height - margin),
  };
}
