/** Light/dark appearance. The preference is a per-device display convenience,
 * kept in localStorage because the pre-paint script in app/layout.tsx must read
 * it synchronously; learner records stay in IndexedDB. */
export type ThemePreference = "system" | "light" | "dark";
export type Theme = "light" | "dark";

export const themeStorageKey = "theme-preference";

/** The page ground of each theme, for the browser and status bars. Matches --background in base.css. */
export const themeColors: Record<Theme, string> = { light: "#f8f8f5", dark: "#1d1916" };
const barColorId = "bar-color";


/** Inline, pre-paint: resolves the theme onto <html data-theme> and follows
 * the device setting while the preference is "system". Its own theme-color tag
 * comes first, so the bars follow the theme chosen here and not the device: the
 * browser uses the first tag that matches. Keep it dependency-free. */
export const themeScript = `(function(){var d=document.documentElement,q=matchMedia("(prefers-color-scheme: dark)");function a(){var p=null;try{p=localStorage.getItem("${themeStorageKey}")}catch(e){}var t=p==="dark"||(p!=="light"&&q.matches)?"dark":"light",m=document.getElementById("${barColorId}");d.setAttribute("data-theme",t);if(!m){m=document.createElement("meta");m.id="${barColorId}";m.name="theme-color";document.head.prepend(m)}m.content=t==="dark"?"${themeColors.dark}":"${themeColors.light}"}a();try{q.addEventListener("change",a)}catch(e){}})()`;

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

export function setPreference(preference: ThemePreference) {
  try {
    if (preference === "system") localStorage.removeItem(themeStorageKey);
    else localStorage.setItem(themeStorageKey, preference);
  } catch {
    // Blocked storage: the choice still applies for this page view.
  }
  const theme = resolve(preference);
  const apply = () => {
    document.documentElement.setAttribute("data-theme", theme);
    document.getElementById(barColorId)?.setAttribute("content", themeColors[theme]);
  };
  // The page changes in one step. A cross-fade showed a picture of the page, and a tap on that
  // picture was lost; colour transitions left on would repaint each control at its own speed.
  if (theme !== currentTheme()) {
    const still = document.createElement("style");
    still.textContent = "*,*::before,*::after{transition:none!important}";
    document.head.append(still);
    apply();
    void getComputedStyle(document.body).color;
    requestAnimationFrame(() => still.remove());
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
