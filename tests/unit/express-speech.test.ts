import { afterEach, describe, expect, it, vi } from "vitest";
import { createDeviceSpeech, mandarinVoice, type SpeechState } from "@/lib/express/speech";

const local = { lang: "zh-CN", localService: true } as SpeechSynthesisVoice;
afterEach(() => vi.useRealTimers());
function fixture(voices = [local]) {
  const events = new EventTarget();
  const engine = { getVoices: vi.fn(() => voices), speak: vi.fn(), cancel: vi.fn(),
    addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events) } as unknown as SpeechSynthesis;
  const states: SpeechState[] = [];
  const adapter = createDeviceSpeech(engine, (value) => ({ text: value }) as SpeechSynthesisUtterance, (value) => states.push(value));
  return { engine, adapter, states, events };
}
describe("local device pronunciation", () => {
  it("never autoplays and rejects remote and Cantonese voices", () => {
    expect(mandarinVoice([{ ...local, localService: false }, { ...local, lang: "zh-HK" }, { ...local, lang: "yue-CN" }] as SpeechSynthesisVoice[])).toBeUndefined();
    expect(mandarinVoice([{ ...local, lang: "zh-Hans-CN" }] as SpeechSynthesisVoice[])).toBeTruthy();
    const { engine, adapter } = fixture();
    expect(engine.speak).not.toHaveBeenCalled();
    adapter.speak("word", "你好");
    expect(engine.speak).toHaveBeenCalledWith(expect.objectContaining({ text: "你好", voice: local, rate: 0.7 }));
    adapter.dispose();
  });
  it("bounds delayed discovery, handles unsupported speech and can recheck voices", () => {
    vi.useFakeTimers();
    const { engine, adapter, states, events } = fixture([]);
    expect(states.at(-1)?.status).toBe("loading_voices");
    vi.advanceTimersByTime(1200);
    expect(states.at(-1)?.status).toBe("unavailable");
    vi.mocked(engine.getVoices).mockReturnValue([local]);
    events.dispatchEvent(new Event("voiceschanged"));
    expect(states.at(-1)?.available).toBe(true);
    adapter.dispose();
    const notify = vi.fn();
    createDeviceSpeech(undefined, vi.fn(), notify).dispose();
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ status: "unsupported" }));
  });
  it("cancels previous speech, ignores stale callbacks, exposes errors and stops on disposal", () => {
    const { engine, adapter, states } = fixture();
    adapter.speak("one", "你");
    const first = vi.mocked(engine.speak).mock.calls[0][0];
    adapter.speak("two", "好");
    first.onend?.({} as SpeechSynthesisEvent);
    first.onerror?.({} as SpeechSynthesisErrorEvent);
    expect(states.at(-1)?.active).toBe("two");
    const second = vi.mocked(engine.speak).mock.calls[1][0];
    second.onerror?.({} as SpeechSynthesisErrorEvent);
    expect(states.at(-1)?.status).toBe("error");
    adapter.speak("two", "好"); adapter.speak("two", "好");
    expect(states.at(-1)?.active).toBeNull();
    adapter.dispose();
    expect(engine.cancel).toHaveBeenCalled();
  });
});
