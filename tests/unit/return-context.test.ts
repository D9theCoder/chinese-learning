import { describe, expect, it } from "vitest";
import { isSafeReturnPath, readReturnPath, writingHref } from "@/lib/navigation/return-context";

describe("return destinations for character practice", () => {
  it("accepts known same-origin app routes, with their own search and fragment", () => {
    expect(isSafeReturnPath("/vocabulary?q=%E4%BD%A0&kind=all")).toBe(true);
    expect(isSafeReturnPath("/lessons/4#dc2-ec1-l04-s02")).toBe(true);
    expect(isSafeReturnPath("/express/words/dc2-ec1/4?q=xuexi")).toBe(true);
    expect(isSafeReturnPath("/review")).toBe(true);
  });

  it("rejects destinations that leave the app or are malformed", () => {
    expect(isSafeReturnPath("https://evil.example/lessons/1")).toBe(false);
    expect(isSafeReturnPath("//evil.example/lessons/1")).toBe(false);
    expect(isSafeReturnPath("/\\evil.example")).toBe(false);
    expect(isSafeReturnPath("/lessons/%E0%A4%A")).toBe(false);
    expect(isSafeReturnPath("/lessons/1\n")).toBe(false);
    expect(isSafeReturnPath("/lessons/%5csettings")).toBe(false);
    expect(isSafeReturnPath("/vocabulary?q=%ZZ")).toBe(false);
    expect(isSafeReturnPath(`/vocabulary?q=${encodeURIComponent("你".repeat(100))}`)).toBe(true);
    expect(isSafeReturnPath("")).toBe(false);
  });

  it("rejects traversal and unknown routes", () => {
    expect(isSafeReturnPath("/lessons/../settings")).toBe(false);
    expect(isSafeReturnPath("/lessons/%2e%2e/settings")).toBe(false);
    expect(isSafeReturnPath("/settings")).toBe(false);
    expect(isSafeReturnPath("/writing?character=你")).toBe(false);
  });

  it("refuses a nested return chain, even when encoded", () => {
    expect(isSafeReturnPath("/lessons/1?return=%2Fvocabulary")).toBe(false);
    expect(isSafeReturnPath("/vocabulary?return=/review")).toBe(false);
  });

  it("drops unsafe return values when reading search params", () => {
    expect(readReturnPath(new URLSearchParams("return=https%3A%2F%2Fevil.example"))).toBeNull();
    expect(readReturnPath(new URLSearchParams("return=%2Flessons%2F15"))).toBe("/lessons/15");
    expect(readReturnPath(new URLSearchParams(""))).toBeNull();
  });

  it("builds practice links that carry only a safe return destination", () => {
    const safe = writingHref("你", { sourceId: "dc2-ec1-l04-v003", returnTo: "/vocabulary?q=%E4%BD%A0" });
    const params = new URL(safe, "https://app.test").searchParams;
    expect(params.get("character")).toBe("你");
    expect(params.get("source")).toBe("dc2-ec1-l04-v003");
    expect(params.get("return")).toBe("/vocabulary?q=%E4%BD%A0");
    const unsafe = writingHref("你", { returnTo: "https://evil.example" });
    expect(new URL(unsafe, "https://app.test").searchParams.has("return")).toBe(false);
  });
});

describe("saved places in removed screens", () => {
  it("ignores Specialized HSK topic routes when resuming", async () => {
    const { isRemovedStudyPath } = await import("@/lib/navigation/study-destination");
    expect(isRemovedStudyPath("/express/topics")).toBe(true);
    expect(isRemovedStudyPath("/express/topics/hsk-1-curated/essentials?x=1")).toBe(true);
    expect(isRemovedStudyPath("/express/words/dc2-ec1/4")).toBe(false);
  });
});
