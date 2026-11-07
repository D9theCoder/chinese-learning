// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { VocabularyList } from "@/components/source/VocabularyList";
import { PronunciationProvider } from "@/components/pronunciation/Pronunciation";
import { db } from "@/lib/storage/db.client";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
vi.mock("next/navigation", () => ({ usePathname: () => "/express/words/dc2-ec1/4", useSearchParams: () => new URLSearchParams() }));
describe("Express word actions", () => {
  it("keeps sound and details as sibling controls, restores focus, and enrolls only explicitly", async () => {
    const local = { lang: "zh-CN", localService: true } as SpeechSynthesisVoice;
    const speak = vi.fn();
    vi.stubGlobal("speechSynthesis", { getVoices: () => [local], speak, cancel: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() });
    vi.stubGlobal("SpeechSynthesisUtterance", class { text: string; constructor(value: string) { this.text = value; } });
    await db.reviewCards.clear(); await db.lessonProgress.clear();
    render(<PronunciationProvider><VocabularyList pronunciation revision={"a".repeat(64)}
      entries={[{ id: "dc2-ec1-l04-v003", hanzi: "学习", pinyin: "xuéxí", definitions: { en: "study" } }]}
      sourceLinks={{ "dc2-ec1-l04-v003": "/lessons/4?view=source#dc2-ec1-l04-s02" }} /></PronunciationProvider>);
    const sound = screen.getByRole("button", { name: "Device pronunciation: 学习" });
    const details = screen.getByRole("button", { name: "Explore 学习" });
    expect(details.contains(sound)).toBe(false);
    expect(details.parentElement).toBe(sound.parentElement);
    fireEvent.click(sound);
    expect(speak).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await db.reviewCards.count()).toBe(0);
    details.focus(); fireEvent.click(details);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open original source" }).getAttribute("href")).toContain("?view=source#");
    fireEvent.click(screen.getByRole("button", { name: "Add to vocabulary review" }));
    await waitFor(async () => expect(await db.reviewCards.count()).toBe(1));
    expect(await db.lessonProgress.count()).toBe(0);
    expect((await db.reviewCards.toArray())[0].sourceItemId).toBe("dc2-ec1-l04-v003");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Close vocabulary" })); });
    await waitFor(() => expect(document.activeElement).toBe(details));
  });
});
