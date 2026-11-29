// @vitest-environment jsdom
import { render, waitFor } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { LessonSlide } from "@/components/lessons/lesson-slides";
import { useFragmentNavigation } from "@/components/lessons/use-fragment-navigation";

const slides = [
  { id: "s01", sectionId: "s01", anchorIds: [] },
  { id: "s03", sectionId: "s03", anchorIds: ["source-word"] },
] as unknown as LessonSlide[];

/** A paged reader that shows only the active slide, and takes a moment to switch. */
function Reader() {
  const [active, setActive] = useState("s01");
  const reader = useRef<HTMLElement>(null);
  useFragmentNavigation({
    lessonId: "l1",
    layout: "paged",
    slides,
    activeSlideId: active,
    onSelectSlide: (id) => setTimeout(() => setActive(id), 100),
    routeQuery: "",
    reader,
  });
  return (
    <article ref={reader}>
      <section id="s01" hidden={active !== "s01"} />
      <section id="s03" hidden={active !== "s03"}>
        <p id="source-word">word</p>
      </section>
    </article>
  );
}

describe("a link to something on another slide", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("scrolls only once that slide is showing", async () => {
    const shown: boolean[] = [];
    Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
      shown.push(!this.closest("[hidden]"));
    });
    // Set without a hashchange event, as on a fresh page load.
    window.history.replaceState(null, "", "/#source-word");
    render(<Reader />);
    await waitFor(() => expect(shown.length).toBeGreaterThan(0));
    expect(shown).toEqual([true]);
  });
});
