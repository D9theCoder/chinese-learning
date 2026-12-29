// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { LessonBody } from "@/components/lessons/LessonBody";
import type { LessonSlide } from "@/components/lessons/lesson-slides";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";

const slides = Array.from({ length: 6 }, (_, index) => ({ id: `s${index}` }) as LessonSlide);
const lesson = { sections: [{ id: "s0" }] } as unknown as LessonCorpus;
const page = (active: string) => (
  <LessonBody
    lesson={lesson}
    layout="paged"
    slides={slides}
    activeSlideId={active}
    renderSlide={(slide, hidden) => <input key={slide.id} aria-label={slide.id} hidden={hidden} />}
    renderFullSection={() => null}
  />
);

describe("paging through a lesson", () => {
  it("shows one slide, mounts only the slides opened, and keeps what was typed on each", async () => {
    await fc.assert(fc.property(fc.array(fc.record({ go: fc.constantFrom(...slides.map(({ id }) => id)), type: fc.string() }), { minLength: 1, maxLength: 15 }), (moves) => {
      const typed = new Map<string, string>();
      const view = render(page(moves[0].go));
      for (const { go, type } of moves) {
        view.rerender(page(go));
        const boxes = [...view.container.querySelectorAll("input")];
        const visible = boxes.filter((box) => !box.hidden).map((box) => box.getAttribute("aria-label"));
        expect(visible).toEqual([go]);
        const box = screen.getByLabelText(go) as HTMLInputElement;
        expect(box.value).toBe(typed.get(go) ?? "");
        fireEvent.change(box, { target: { value: type } });
        typed.set(go, box.value);
        // In the book's order, whatever order they were opened in.
        expect(boxes.map((entry) => entry.getAttribute("aria-label"))).toEqual(slides.map(({ id }) => id).filter((id) => typed.has(id)));
      }
      cleanup();
    }));
  });
});
