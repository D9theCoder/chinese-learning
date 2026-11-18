// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DevicePronunciationProvider, PronunciationNotice, SoundButton } from "@/components/pronunciation/Pronunciation";
import { SectionRenderer } from "@/components/lessons/SectionRenderer";
import { SourceContent } from "@/components/source/SourceContent";
import { WritingPage } from "@/components/writing/WritingPage";
import type { Section } from "@/lib/corpus/lesson.generated";
import { db } from "@/lib/storage/db.client";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("next/dynamic", () => ({ default: () => () => <div>Writing canvas fixture</div> }));

const local = { lang: "zh-CN", localService: true } as SpeechSynthesisVoice;
function speech(voices = [local]) {
  const engine = { getVoices: () => voices, speak: vi.fn(), cancel: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal("speechSynthesis", engine);
  vi.stubGlobal("SpeechSynthesisUtterance", class { text: string; constructor(value: string) { this.text = value; } });
  return engine;
}

beforeEach(async () => {
  window.history.replaceState(null, "", "/");
  await db.lessonProgress.clear();
  await db.reviewCards.clear();
  await db.writingAttempts.clear();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("pronunciation in Lessons and Writing", () => {
  it("speaks source Hanzi from lesson rows and nested examples only on request", async () => {
    const engine = speech();
    const section = {
      id: "synthetic-speech-vocabulary", type: "vocabulary", order: 1,
      source: { source_id: "synthetic-speech-fixture", pdf_page: 1 },
      verification: { status: "unreviewed", source_origin: "generated" },
      content: { entries: [{ id: "synthetic-word", hanzi: "学习", pinyin: "xuéxí", definitions: { en: "study" } }] },
    } as Section;
    const before = JSON.stringify(section);
    render(<DevicePronunciationProvider scope="lesson">
      <SectionRenderer section={section} revision={"a".repeat(64)} learning />
      <SourceContent pronunciation value={{ examples: [
        { hanzi: "我学习汉语。", pinyin: "Wǒ xuéxí Hànyǔ." },
        { hanzi: "你呢？", pinyin: null },
      ], template_zh: "……的时候", english: "English with 汉语", missing: null }} presentation="source" />
    </DevicePronunciationProvider>);
    expect(engine.speak).not.toHaveBeenCalled();
    const sound = screen.getByRole("button", { name: "Device pronunciation: 学习" });
    expect(screen.getByRole("button", { name: /^学习,/ }).contains(sound)).toBe(false);
    fireEvent.click(sound);
    expect(engine.speak).toHaveBeenLastCalledWith(expect.objectContaining({ text: "学习", voice: local, rate: 0.7 }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Device pronunciation: 我学习汉语。" }));
    expect(engine.speak).toHaveBeenLastCalledWith(expect.objectContaining({ text: "我学习汉语。" }));
    expect(screen.queryByRole("button", { name: "Device pronunciation: ……的时候" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Device pronunciation: English with 汉语" })).toBeNull();
    expect(screen.getByRole("table")).toBeTruthy();
    expect(JSON.stringify(section)).toBe(before);
    expect(await db.lessonProgress.count()).toBe(0);
    expect(await db.reviewCards.count()).toBe(0);
  });
  it("keeps mixed source text visible but omits duplicated pinyin from playback", () => {
    const engine = speech();
    const explanation = "人民币有三个单位：元 (yuán)、角 (jiǎo)、分 (fēn)。";
    render(<DevicePronunciationProvider scope="mixed-source">
      <SourceContent pronunciation value={{ explanation_zh: explanation }} />
    </DevicePronunciationProvider>);
    expect(screen.getByText(explanation)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: `Device pronunciation: ${explanation}` }));
    expect(engine.speak).toHaveBeenLastCalledWith(expect.objectContaining({
      text: "人民币有三个单位：元、角、分。", voice: local, lang: "zh-CN",
    }));
  });

  it("stops when a screen's scope changes or it unmounts, without autoplay", () => {
    const engine = speech();
    const content = <SoundButton id="character" hanzi="学" />;
    const view = render(<DevicePronunciationProvider scope="first">{content}</DevicePronunciationProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Device pronunciation: 学" }));
    const cancels = engine.cancel.mock.calls.length;
    view.rerender(<DevicePronunciationProvider scope="second">{content}</DevicePronunciationProvider>);
    expect(engine.cancel.mock.calls.length).toBeGreaterThan(cancels);
    expect(engine.speak).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Device pronunciation: 学" }).getAttribute("aria-pressed")).toBe("false");
    const beforeUnmount = engine.cancel.mock.calls.length;
    view.unmount();
    expect(engine.cancel.mock.calls.length).toBeGreaterThan(beforeUnmount);
  });

  it("keeps source heading names separate from pronunciation controls", () => {
    speech();
    render(<DevicePronunciationProvider scope="grammar"><SourceContent pronunciation value={{ topic_zh: "您好", topic_en: "Nín hǎo!" }} /></DevicePronunciationProvider>);
    const heading = screen.getByRole("heading", { name: "您好" });
    expect(heading.contains(screen.getByRole("button", { name: "Device pronunciation: 您好" }))).toBe(false);
  });

  it("hides the unavailable notice passively, shows it when required, and lets learners dismiss it", () => {
    speech();
    const view = render(<DevicePronunciationProvider scope="ready"><PronunciationNotice /></DevicePronunciationProvider>);
    expect(screen.queryByText("Device pronunciation")).toBeNull();
    view.unmount();
    speech([{ ...local, localService: false }]);
    const passive = render(<DevicePronunciationProvider scope="unavailable-passive"><PronunciationNotice /><SoundButton id="character" hanzi="学" /></DevicePronunciationProvider>);
    expect(screen.queryByText("Device pronunciation")).toBeNull();
    expect((screen.getByRole("button", { name: "Device pronunciation: 学" }) as HTMLButtonElement).disabled).toBe(true);
    passive.unmount();
    render(<DevicePronunciationProvider scope="unavailable-required"><PronunciationNotice required /><SoundButton id="character" hanzi="学" /></DevicePronunciationProvider>);
    expect(screen.getByText("Device pronunciation")).toBeTruthy();
    expect(screen.getByText(/· Unavailable/)).toBeTruthy();
    fireEvent.click(screen.getByText("Voice setup"));
    expect(screen.getByText(/Install or enable a local Mandarin voice/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Voice settings" }).getAttribute("href")).toBe("/settings#sound");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss pronunciation notice" }));
    expect(screen.queryByText("Device pronunciation")).toBeNull();
  });

  it("speaks the selected writing character and source word, and stops on selection", async () => {
    const engine = speech();
    window.history.replaceState(null, "", "/writing?character=学&source=dc2-ec1-l04-v003");
    vi.stubGlobal("fetch", vi.fn(async (url: string) => ({ ok: true, json: async () => url.includes("/items/")
      ? { data: { hanzi: "学习", pinyin: "xuéxí" }, corpus_revision: "a".repeat(64) }
      : { data: [
        { character: "学", id: "dc2-ec1-l04-v003", hanzi: "学习", sources: [] },
        { character: "习", id: "dc2-ec1-l04-v003", hanzi: "学习", sources: [] },
      ], corpus_revision: "a".repeat(64) } })));
    render(<WritingPage />);
    const characterSound = await screen.findByRole("button", { name: "Device pronunciation: 学" });
    await waitFor(() => expect((screen.getByRole("button", { name: "Next character" }) as HTMLButtonElement).disabled).toBe(false));
    expect(engine.speak).not.toHaveBeenCalled();
    fireEvent.click(characterSound);
    expect(engine.speak).toHaveBeenLastCalledWith(expect.objectContaining({ text: "学" }));
    fireEvent.click(screen.getByRole("button", { name: "Device pronunciation: 学习" }));
    expect(engine.speak).toHaveBeenLastCalledWith(expect.objectContaining({ text: "学习" }));
    const cancels = engine.cancel.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Next character" }));
    expect(await screen.findByRole("button", { name: "Device pronunciation: 习" })).toBeTruthy();
    expect(engine.cancel.mock.calls.length).toBeGreaterThan(cancels);
    expect(engine.speak).toHaveBeenCalledTimes(2);
    expect(await db.writingAttempts.count()).toBe(0);
    expect(await db.reviewCards.count()).toBe(0);
    expect(await db.lessonProgress.count()).toBe(0);
  });
});
