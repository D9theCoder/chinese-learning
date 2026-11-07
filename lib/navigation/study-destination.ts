import { resumablePathPattern } from "@/lib/navigation/routes";
/** Only known study routes can be restored from learner-owned records. */
export function isStudyPath(value: string): boolean {
  if (value.length > 4096 || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/u.test(value)) return false;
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
