// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ListeningItem, type ListeningItemProps } from "@/components/exercises/ListeningItem";
import { DevicePronunciationProvider } from "@/components/pronunciation/Pronunciation";

const local = { lang: "zh-CN", localService: true } as SpeechSynthesisVoice;
function stubSpeech(voices: SpeechSynthesisVoice[] = [local]) {
  const engine = { getVoices: () => voices, speak: vi.fn(), cancel: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal("speechSynthesis", engine);
  vi.stubGlobal("SpeechSynthesisUtterance", class { text: string; constructor(value: string) { this.text = value; } });
  return engine;
}
const options = [
  { id: "0", label: "你好", lang: "zh-Hans" as const },
  { id: "1", label: "谢谢", lang: "zh-Hans" as const },
  { id: "2", label: "再见", lang: "zh-Hans" as const },
  { id: "3", label: "对不起", lang: "zh-Hans" as const },
];
function item(props: Partial<ListeningItemProps> = {}) {
  return (
    <DevicePronunciationProvider scope="test">
      <ListeningItem
        id="q1"
        audio={{ kind: "voice", hanzi: "谢谢" }}
        prompt="Which word do you hear?"
        options={options}
        answerId="1"
        reveal="You heard 谢谢."
        {...props}
      />
    </DevicePronunciationProvider>
  );
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("ListeningItem", () => {
  it("plays the device voice on tap, never on arrival, and hides the answer text", async () => {
    const engine = stubSpeech();
    render(item());
    const play = await screen.findByRole("button", { name: "Play the word" });
    expect(engine.speak).not.toHaveBeenCalled();
    fireEvent.click(play);
    expect(engine.speak).toHaveBeenCalledOnce();
    expect(screen.queryByText("You heard 谢谢.")).toBeNull();
  });

  it("scores one point for a correct pick and locks after the first choice", async () => {
    stubSpeech();
    const onResult = vi.fn();
    const onContinue = vi.fn();
    render(item({ onResult, onContinue }));
    await screen.findByRole("button", { name: "Play the word" });
    fireEvent.click(screen.getByRole("button", { name: /谢谢/ }));
    expect(onResult).toHaveBeenCalledWith({ chosenId: "1", correct: true, points: 1 });
    expect(screen.getByText("You heard 谢谢.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /你好/ }));
    expect(onResult).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onContinue).toHaveBeenCalledOnce();
  });

  it("scores nothing for a miss, shows the right tile and answers to number keys", async () => {
    stubSpeech();
    const onResult = vi.fn();
    const { container } = render(item({ onResult }));
    await screen.findByRole("button", { name: "Play the word" });
    fireEvent.keyDown(container.querySelector("[data-slot=listening-item]")!, { key: "1" });
    expect(onResult).toHaveBeenCalledWith({ chosenId: "0", correct: false, points: 0 });
    expect(screen.getByRole("button", { name: /你好/ }).getAttribute("data-state")).toBe("incorrect");
    expect(screen.getByRole("button", { name: /谢谢/ }).getAttribute("data-state")).toBe("correct");
    expect(screen.getByText("Not quite")).toBeTruthy();
  });

  it("disables playback with a notice when no Mandarin voice exists", async () => {
    stubSpeech([]);
    render(item());
    expect(await screen.findByText("Device pronunciation", {}, { timeout: 3000 })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Play the word" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("plays a bundled recording for bare pinyin without the device voice", async () => {
    const engine = stubSpeech([]);
    const play = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("Audio", class { play = play; pause = vi.fn(); load = vi.fn(); removeAttribute = vi.fn(); constructor(public src: string) {} });
    render(item({ audio: { kind: "recording", src: "/phonetics/syllables/ban1.mp3" } }));
    fireEvent.click(await screen.findByRole("button", { name: "Play the word" }));
    expect(play).toHaveBeenCalledOnce();
    expect(engine.speak).not.toHaveBeenCalled();
  });

  it("defers reveal and allows changing selection in deferred mode", async () => {
    stubSpeech();
    const onResult = vi.fn();
    const onSelect = vi.fn();
    render(item({ mode: "deferred", onSelect, onResult }));
    await screen.findByRole("button", { name: "Play the word" });

    const wrongTile = screen.getByRole("button", { name: /你好/ });
    const rightTile = screen.getByRole("button", { name: /谢谢/ });

    fireEvent.click(wrongTile);
    expect(onSelect).toHaveBeenCalledWith("0");
    expect(onResult).not.toHaveBeenCalled();
    expect(screen.queryByText("You heard 谢谢.")).toBeNull();
    expect(screen.queryByText("Not quite")).toBeNull();
    expect(screen.queryByText("Correct")).toBeNull();
    expect(wrongTile.getAttribute("data-state")).toBe("selected");
    expect(rightTile.getAttribute("data-state")).toBe("default");

    fireEvent.click(rightTile);
    expect(onSelect).toHaveBeenCalledWith("1");
    expect(onResult).not.toHaveBeenCalled();
    expect(rightTile.getAttribute("data-state")).toBe("selected");
    expect(wrongTile.getAttribute("data-state")).toBe("default");
    expect(screen.queryByText("Correct")).toBeNull();
  });

  it("spans the fifth option across both columns for five-option tone questions", async () => {
    stubSpeech();
    const fiveOptions = [
      ...options,
      { id: "4", label: "Neutral tone" },
    ];
    render(item({ options: fiveOptions }));
    await screen.findByRole("button", { name: "Play the word" });
    const fifth = screen.getByRole("button", { name: /Neutral tone/ });
    expect(fifth.className).toContain("col-span-2");
  });
});
