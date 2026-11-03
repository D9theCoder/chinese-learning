/** Light/dark appearance. The preference is a per-device display convenience,
 * kept in localStorage because the pre-paint script in app/layout.tsx must read
 * it synchronously; learner records stay in IndexedDB. */
export type ThemePreference = "system" | "light" | "dark";
export type Theme = "light" | "dark";

export const themeStorageKey = "theme-preference";

/** Inline, pre-paint: resolves the theme onto <html data-theme> and follows
 * the device setting while the preference is "system". Keep it dependency-free. */
export const themeScript = `(function(){var d=document.documentElement,q=matchMedia("(prefers-color-scheme: dark)");function a(){var p=null;try{p=localStorage.getItem("${themeStorageKey}")}catch(e){}d.setAttribute("data-theme",p==="dark"||(p!=="light"&&q.matches)?"dark":"light")}a();try{q.addEventListener("change",a)}catch(e){}})()`;

export function readPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(themeStorageKey);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

export function currentTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function resolve(preference: ThemePreference): Theme {
  if (preference !== "system") return preference;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Saves the preference and applies it, cross-fading the page where supported. */
export function setPreference(preference: ThemePreference) {
  try {
    if (preference === "system") localStorage.removeItem(themeStorageKey);
    else localStorage.setItem(themeStorageKey, preference);
  } catch {
    // Blocked storage: the choice still applies for this page view.
  }
  const theme = resolve(preference);
  const apply = () => document.documentElement.setAttribute("data-theme", theme);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (theme !== currentTheme()) {
    if (!reduced && typeof document.startViewTransition === "function") document.startViewTransition(apply);
    else apply();
  }
  window.dispatchEvent(new Event("themepreferencechange"));
}

/** For useSyncExternalStore: the resolved theme changes on toggles and device switches. */
export function subscribeTheme(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  window.addEventListener("themepreferencechange", notify);
  return () => {
    observer.disconnect();
    window.removeEventListener("themepreferencechange", notify);
  };
}
