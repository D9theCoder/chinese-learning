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
  it.each([
    ["你好！ Nǐ hǎo!", "你好！"],
    ["老师 lǎoshī", "老师"],
    ["爸爸 (bàba, dad)、妈妈（māma, mom）。", "爸爸、妈妈。"],
    ["人民币有三个单位：元 (yuán)、角 (jiǎo)、分 (fēn)。", "人民币有三个单位：元、角、分。"],
    ["如 dì'èr (第二)、Xī'ān (西安)、pí'ǎo (皮袄)。", "如 (第二)、(西安)、(皮袄)。"],
    ["“不” (bu\u0300) 本调是第四声。", "“不” 本调是第四声。"],
    ["11-99 由十与一位数组合；100为一百 (yìbǎi)。", "11-99 由十与一位数组合；100为一百。"],
    ["你好！今天是10月15日。", "你好！今天是10月15日。"],
  ])("speaks Chinese without Latin annotations: %s", (source, expected) => {
    const { engine, adapter } = fixture();
    adapter.speak("mixed", source);
    const request = vi.mocked(engine.speak).mock.calls[0][0];
    expect(request.text.replace(/\s+/gu, "")).toBe(expected.replace(/\s+/gu, ""));
    adapter.dispose();
  });
  it.each([
    ["zh_CN", "zh-CN"],
    ["zh_SG", "zh-SG"],
    ["zh_TW", "zh-TW"],
    ["zh_CN_#Hans", "zh-Hans-CN"],
    ["zh_TW_#Hant", "zh-Hant-TW"],
    ["zh__#Hans", "zh-Hans"],
    ["cmn_CN", "cmn-CN"],
  ])("enables Android voice %s and speaks with locale %s", (lang, expectedLang) => {
    const voice = { ...local, lang };
    const { engine, adapter, states } = fixture([voice]);
    expect(states.at(-1)?.available).toBe(true);
    expect(engine.speak).not.toHaveBeenCalled();
    adapter.speak("word", "你好");
    expect(engine.speak).toHaveBeenCalledWith(expect.objectContaining({ text: "你好", voice, lang: expectedLang }));
    adapter.dispose();
  });
  it("prefers mainland Mandarin regardless of locale separator", () => {
    const taiwan = { ...local, lang: "zh_TW" };
    const mainland = { ...local, lang: "zh_CN" };
    expect(mandarinVoice([taiwan, mainland])).toBe(mainland);
  });
  it.each([
    { ...local, lang: "zh_CN", localService: false },
    { ...local, lang: "zh_HK" },
    { ...local, lang: "yue_CN" },
    { ...local, lang: "zh_HK_#Hant" },
    { ...local, lang: "en_US" },
  ])("keeps incompatible Android voice $lang (local: $localService) unavailable", (voice) => {
    const { engine, adapter, states } = fixture([voice]);
    expect(states.at(-1)?.status).toBe("unavailable");
    adapter.speak("word", "你好");
    expect(engine.speak).not.toHaveBeenCalled();
    adapter.dispose();
  });
  it("bounds delayed discovery, handles unsupported speech and can recheck voices", () => {
    vi.useFakeTimers();
    const { engine, adapter, states, events } = fixture([]);
    expect(states.at(-1)?.status).toBe("loading_voices");
    vi.advanceTimersByTime(1200);
    expect(states.at(-1)?.status).toBe("unavailable");
    vi.mocked(engine.getVoices).mockReturnValue([{ ...local, lang: "zh_CN" }]);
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
