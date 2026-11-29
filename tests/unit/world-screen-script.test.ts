// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { isWorldScreenPath, worldScreenScript } from "@/lib/express/routes";

/** Runs the pre-paint script as the browser would for `pathname`. */
function marks(pathname: string) {
  document.documentElement.removeAttribute("data-world");
  new Function("location", worldScreenScript)({ pathname });
  return document.documentElement.hasAttribute("data-world");
}

const segments = [
  "express", "chart", "words", "grammar", "flagged", "lessons", "learn",
  "hsk-1", "hsk-12", "hsk-0", "hsk-100", "r00", "r01", "r1", "r10", "r010", "r100", "r1000",
  "boss", "l1", "l12", "l0", "l100", "a2", "b1",
];

describe("worldScreenScript", () => {
  it("marks exactly the paths isWorldScreenPath accepts", () => {
    const paths = ["/", "//express", "/express/", "/express//hsk-1/", "/expressway", "/lessons/4"];
    for (const first of segments) {
      paths.push(`/${first}`);
      for (const second of segments) {
        paths.push(`/express/${first}/${second}`, `/${first}/${second}`);
        for (const third of segments) paths.push(`/express/hsk-1/${second}/${third}`, `/express/${first}/r01/${third}`);
      }
      paths.push(`/express/${first}`, `/express/hsk-1/r01/l1/${first}`);
    }
    const accepted = paths.filter((path) => isWorldScreenPath(path));
    expect(accepted.length).toBeGreaterThan(10);
    expect(paths.filter(marks)).toEqual(accepted);
  });
});
