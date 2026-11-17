// @vitest-environment jsdom
import { readFile } from "node:fs/promises";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DevicePronunciationProvider, SoundButton } from "@/components/pronunciation/Pronunciation";
import { SectionRenderer } from "@/components/lessons/SectionRenderer";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function media() {
  const players: { src: string; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn>; onerror: (() => void) | null }[] = [];
  vi.stubGlobal("Audio", class {
    src: string;
    play = vi.fn().mockResolvedValue(undefined);
    pause = vi.fn();
    load = vi.fn();
    removeAttribute = vi.fn();
    onerror = null;
    constructor(src: string) { this.src = src; players.push(this); }
  });
  return players;
}

describe("phonetics recording controls", () => {
  it.each([1, 2, 3])("covers Lesson %i's initials and finals and preserves its printed labels", async (number) => {
    const players = media();
    vi.stubGlobal("speechSynthesis", undefined);
    const lesson: LessonCorpus = JSON.parse(await readFile(`books/dc2-ec1/lessons/l0${number}.json`, "utf8"));
    const section = lesson.sections.find((section) => section.type === "phonetics" && Array.isArray(section.content.notes))!;
    const before = JSON.stringify(section);
    render(<DevicePronunciationProvider scope={`lesson:${number}`}><SectionRenderer section={section} revision={"a".repeat(64)} /></DevicePronunciationProvider>);
    const buttons = screen.getAllByRole("button", { name: /, example .+, play$/ });
    expect(buttons).toHaveLength(number === 1 ? 28 : number === 2 ? 15 : 13);
    expect(players).toHaveLength(0);
    expect((buttons[0] as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(buttons[0]);
    expect(players[0].play).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: /, example .+, stop$/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /, example .+, stop$/ }));
    expect(players[0].pause).toHaveBeenCalled();
    expect(JSON.stringify(section)).toBe(before);
    if (number === 2) {
      expect(screen.getByText("uei(ui)")).toBeTruthy();
      expect(screen.getByText("[uei]")).toBeTruthy();
    }
    if (number === 3) {
      expect(screen.getByText("ün")).toBeTruthy();
      expect(screen.getByText("[yn]")).toBeTruthy();
      // The whole tile is the control: name, then press state.
      expect(screen.getByRole("button", { name: "ün, example yūn, play" }).getAttribute("aria-pressed")).toBe("false");
    }
  });

  it("cancels recordings for device speech and scope changes, and announces failure", async () => {
    const players = media();
    const engine = { getVoices: () => [{ lang: "zh-CN", localService: true }], speak: vi.fn(), cancel: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal("speechSynthesis", engine);
    vi.stubGlobal("SpeechSynthesisUtterance", class { text: string; constructor(text: string) { this.text = text; } });
    const lesson: LessonCorpus = JSON.parse(await readFile("books/dc2-ec1/lessons/l03.json", "utf8"));
    const section = lesson.sections.find((section) => section.type === "phonetics" && Array.isArray(section.content.notes))!;
    const content = <><SectionRenderer section={section} revision={"a".repeat(64)} /><SoundButton id="hanzi" hanzi="学" /></>;
    const view = render(<DevicePronunciationProvider scope="first">{content}</DevicePronunciationProvider>);
    const record = () => screen.getByRole("button", { name: "j, example jī, play" });
    fireEvent.click(record());
    fireEvent.click(screen.getByRole("button", { name: "Device pronunciation: 学" }));
    expect(players[0].pause).toHaveBeenCalled();
    expect(engine.speak).toHaveBeenCalledOnce();
    const cancels = engine.cancel.mock.calls.length;
    fireEvent.click(record());
    expect(engine.cancel.mock.calls.length).toBeGreaterThan(cancels);
    view.rerender(<DevicePronunciationProvider scope="second">{content}</DevicePronunciationProvider>);
    expect(players[1].pause).toHaveBeenCalled();
    fireEvent.click(record());
    // The native media error callback is assigned by the recording adapter.
    await act(async () => { players[2].onerror?.(); });
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", expect.stringContaining("try again"));
  });
});
