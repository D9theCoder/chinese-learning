// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { AppShell } from "@/components/layout/AppShell";
import { StudyHub } from "@/components/layout/StudyHub";
import { db } from "@/lib/storage/db.client";

const route = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(cleanup);
beforeEach(async () => { await db.studyDestinations.clear(); });

describe("grouped mobile navigation", () => {
  it.each([
    ["/", "Home"], ["/learn", null], ["/lessons/4", "Lessons"],
    ["/appendices/dc2-ec1-app-lp01", "Lessons"],
    ["/express/words/dc2-ec1/4", "Express"],
    ["/practice", "Practice"], ["/writing", "Practice"],
    ["/quiz", "Practice"], ["/quiz/play", "Practice"],
    ["/review", "Review"], ["/vocabulary", null],
  ])("keeps one parent selected on %s", (pathname, label) => {
    route.pathname = pathname;
    render(<AppShell expressVersion="world"><h1>Study</h1></AppShell>);
    const nav = within(screen.getByRole("navigation", { name: "Mobile navigation" }));
    expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual(["Home", "Lessons", "Express", "Practice", "Review"]);
    expect(nav.queryAllByRole("link", { current: "page" }).map((link) => link.textContent)).toEqual(label ? [label] : []);
    const desktop = within(screen.getByRole("navigation", { name: "Main navigation" }));
    expect(desktop.queryAllByRole("link", { current: "page" })).toHaveLength(["/learn", "/practice"].includes(pathname) ? 0 : 1);
    expect(desktop.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Home", "/"], ["Lessons", "/lessons"], ["Express Learn", "/express"],
      ["Writing", "/writing"], ["Review", "/review"], ["Vocabulary", "/vocabulary"],
      ["Quiz", "/quiz"], ["Settings", "/settings"],
    ]);
  });

  it.each(["/settings", "/quizzes", "/expressions", "/writing-other"]) (
    "does not select an unrelated tab on %s", (pathname) => {
      route.pathname = pathname;
      render(<AppShell expressVersion="world">Study</AppShell>);
      const nav = within(screen.getByRole("navigation", { name: "Mobile navigation" }));
      expect(nav.queryByRole("link", { current: "page" })).toBeNull();
    },
  );
});

describe("study hubs", () => {
  it("resumes the latest Learn activity with its filters and anchor, independently of Writing", async () => {
    await db.studyDestinations.bulkPut([
      { id: "lesson", href: "/lessons/4?view=source#dc2-ec1-l04-s03", label: "Lesson 4", position: 420, updatedAt: "2026-11-03T01:00:00Z" },
      { id: "writing", href: "/writing?character=习", label: "Character writing practice", position: 0, updatedAt: "2026-11-03T02:00:00Z" },
    ]);
    const original = await db.studyDestinations.toArray();
    render(<StudyHub kind="learn" />);
    await waitFor(() => expect(screen.getByRole("link", { name: "Continue learning" }).getAttribute("href")).toBe("/lessons/4?view=source&resumeStudy=1#dc2-ec1-l04-s03"));
    const activities = within(screen.getByRole("navigation", { name: "Learn activities" }));
    expect(activities.getByRole("link", { name: /Textbook lessons/ }).getAttribute("href")).toBe("/lessons");
    expect(activities.getByRole("link", { name: /Express Learn/ }).getAttribute("href")).toBe("/express");
    expect(await db.studyDestinations.toArray()).toEqual(original);
  });

  it("keeps Practice entry points available while resuming the selected writing character", async () => {
    await db.studyDestinations.put({ id: "writing", href: "/writing?character=习&source=dc2-ec1-l04-v003", label: "Character writing practice", position: 0, updatedAt: "2026-11-03T02:00:00Z" });
    render(<StudyHub kind="practice" />);
    await waitFor(() => expect(screen.getByRole("link", { name: "Continue handwriting" }).getAttribute("href")).toContain("character=%E4%B9%A0&source=dc2-ec1-l04-v003&resumeStudy=1"));
    const activities = within(screen.getByRole("navigation", { name: "Practice activities" }));
    expect(activities.getByRole("link", { name: /Handwriting/ }).getAttribute("href")).toBe("/writing");
    expect(activities.getByRole("link", { name: /Quiz/ }).getAttribute("href")).toBe("/quiz");
  });
});

describe("Express world chrome", () => {
  it.each(["/express", "/express/hsk-1", "/express/hsk-1/r02", "/express/hsk-1/r02/l3", "/express/hsk-1/r02/boss"])(
    "marks %s as a world screen and renders no header",
    (pathname) => {
      route.pathname = pathname;
      const { container } = render(<AppShell expressVersion="world"><h1>World</h1></AppShell>);
      expect(container.querySelector("main[data-world-screen]")).not.toBeNull();
      expect(container.querySelector("header")).toBeNull();
      expect(screen.getByRole("navigation", { name: "Mobile navigation" })).toBeTruthy();
      expect(screen.getByRole("navigation", { name: "Main navigation" })).toBeTruthy();
    },
  );

  it.each(["/express/words", "/express/grammar", "/learn", "/"])("keeps the full chrome on %s", (pathname) => {
    route.pathname = pathname;
    const { container } = render(<AppShell expressVersion="world"><h1>Paper</h1></AppShell>);
    expect(container.querySelector("main[data-world-screen]")).toBeNull();
    expect(container.querySelector("header")).not.toBeNull();
  });

  it("keeps the full chrome on the landing when the legacy hub is configured", () => {
    route.pathname = "/express";
    const { container } = render(<AppShell expressVersion="legacy"><h1>Hub</h1></AppShell>);
    expect(container.querySelector("main[data-world-screen]")).toBeNull();
    expect(container.querySelector("header")).not.toBeNull();
  });
});
