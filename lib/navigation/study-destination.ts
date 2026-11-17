import { isAppPathCandidate } from "@/lib/navigation/app-path";
import { resumablePathPattern } from "@/lib/navigation/routes";
/** Screens that no longer exist (removed Specialized HSK topics); saved places there are ignored. */
export function isRemovedStudyPath(value: string): boolean {
  return /^\/express\/topics(?:[/?#]|$)/u.test(value);
}
/** Only known study routes can be restored from learner-owned records. */
export function isStudyPath(value: string): boolean {
  if (!isAppPathCandidate(value)) return false;
  try {
    const url = new URL(value, "https://study.invalid");
    if (url.origin !== "https://study.invalid") return false;
    const decoded = decodeURIComponent(value);
    if (/[\\\u0000-\u001f\u007f]/u.test(decoded) || value.split(/[?#]/u)[0].split("/").some((segment) => [".", ".."].includes(decodeURIComponent(segment)))) return false;
    return resumablePathPattern.test(url.pathname);
  } catch { return false; }
}

export function resumeStudyHref(href: string) {
  const url = new URL(href, "https://study.invalid");
  url.searchParams.set("resumeStudy", "1");
  return `${url.pathname}${url.search}${url.hash}`;
}
