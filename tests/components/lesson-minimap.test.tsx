// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { LessonMinimap, type MinimapSection } from "@/components/lessons/LessonMinimap";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const sections: MinimapSection[] = [
  { id: "source-2", order: 2, title: "Phonetic notes", lang: "en", studied: false, flagged: false },
  { id: "source-7", order: 7, title: "Text vocabulary", lang: "en", studied: true, flagged: true },
];

it("keeps source numbering and independent studied, flagged, and current states", () => {
  const onNavigate = vi.fn();
  render(<LessonMinimap sections={[...sections].reverse()} selectedId="source-7" loading={false} flagsUnavailable={false} onNavigate={onNavigate} />);
  const links = screen.getAllByRole("link");
  expect(links.map((link) => link.textContent)).toEqual(["2", "7"]);
  expect(links[1].getAttribute("aria-label")).toContain("Flagged · studied");
  expect(links[1].getAttribute("data-state")).toBe("perfect");
  expect(links[1].getAttribute("aria-current")).toBe("location");
  expect(links[1].querySelector(".lesson-map-flag")).not.toBeNull();
  expect(links[1].querySelector(".lesson-map-check")).not.toBeNull();
  fireEvent.click(links[0]);
  expect(onNavigate).toHaveBeenCalledWith("source-2");
});

it("filters flags without renumbering, and recovers if the remaining flag is removed", () => {
  const props = { selectedId: "source-2", loading: false, flagsUnavailable: false, onNavigate: vi.fn() };
  const view = render(<LessonMinimap sections={sections} {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Flagged only (1)" }));
  expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["7"]);
  view.rerender(<LessonMinimap sections={sections.map((section) => ({ ...section, flagged: false }))} {...props} />);
  expect(screen.getByRole("status").textContent).toContain("No visible sections are flagged");
  fireEvent.click(screen.getByRole("button", { name: "Show all sections" }));
  expect(screen.getAllByRole("link")).toHaveLength(2);
});

it("announces loading and unavailable flags without claiming unfinished progress", () => {
  const props = { sections, selectedId: "source-2", onNavigate: vi.fn() };
  const view = render(<LessonMinimap {...props} loading flagsUnavailable={false} />);
  expect(screen.getAllByRole("link")[0].getAttribute("aria-label")).toContain("Loading status");
  expect(within(screen.getByRole("navigation")).getByRole("button").hasAttribute("disabled")).toBe(true);
  view.rerender(<LessonMinimap {...props} loading={false} flagsUnavailable />);
  expect(screen.getAllByRole("link")[0].getAttribute("aria-label")).toContain("Status unavailable");
  expect(screen.getAllByRole("link")[1].getAttribute("aria-label")).toContain("Studied · flag status unavailable");
});
