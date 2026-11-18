// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DevicePronunciationProvider } from "@/components/pronunciation/Pronunciation";
import { PhoneticContrasts } from "@/components/lessons/PhoneticContrasts";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function media() {
  const players: { src: string; play: ReturnType<typeof vi.fn>; onended: (() => void) | null }[] = [];
  vi.stubGlobal("Audio", class {
    src: string;
    play = vi.fn().mockResolvedValue(undefined);
    pause = vi.fn(); load = vi.fn(); removeAttribute = vi.fn();
    onerror = null; onended: (() => void) | null = null;
    constructor(src: string) { this.src = src; players.push(this); }
  });
  return players;
}
const groups = [{ pair: "j — zh", words: ["ju — zhu", "xyz — zhu", "zànzhù"] }];
const view = () => render(<DevicePronunciationProvider scope="t"><PhoneticContrasts groups={groups} /></DevicePronunciationProvider>);

describe("PhoneticContrasts", () => {
  it("heads each group with the pair as a middle dot and renders syllables as named buttons", () => {
    vi.stubGlobal("speechSynthesis", undefined);
    media();
    view();
    expect(screen.getByRole("heading", { name: "j · zh" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Play ju" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Play ju then zhu" })).toBeTruthy();
  });
  it("renders a syllable without a clip as plain text and offers no pair control", () => {
    vi.stubGlobal("speechSynthesis", undefined);
    media();
    view();
    expect(screen.queryByRole("button", { name: "Play xyz" })).toBeNull();
    expect(screen.getByText("xyz")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Play xyz then zhu" })).toBeNull();
    expect(document.body.textContent).toContain("zànzhù");
    expect(screen.getAllByRole("button")).toHaveLength(4);
    expect(screen.getAllByRole("button", { name: "Play zhu" })).toHaveLength(2);
  });
  it("plays the pair in sequence, the second only after the first ends", () => {
    vi.stubGlobal("speechSynthesis", undefined);
    const players = media();
    view();
    const pairButton = screen.getByRole("button", { name: "Play ju then zhu" });
    expect(pairButton.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(pairButton);
    expect(screen.getByRole("button", { name: "Play ju then zhu" }).getAttribute("aria-pressed")).toBe("true");
    expect(players.map((p) => p.src)).toEqual(["/phonetics/syllables/ju1.mp3"]);
    players[0].onended?.();
    expect(players.map((p) => p.src)).toEqual(["/phonetics/syllables/ju1.mp3", "/phonetics/syllables/zhu1.mp3"]);
    expect(players[1].play).toHaveBeenCalledOnce();
  });
});
