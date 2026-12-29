// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { prefetchExamples, VocabularyExamples } from "@/components/source/VocabularyExamples";
import { clearSourceCache } from "@/lib/storage/source-cache";

const body = JSON.stringify({
  corpus_revision: "a".repeat(64),
  data: [{ id: "s1", hanzi: "我是学生。", lesson_id: "dc2-ec1-l03" }],
});
const online = () => vi.stubGlobal("fetch", vi.fn(async () => new Response(body)));

afterEach(async () => {
  cleanup();
  await clearSourceCache();
  vi.unstubAllGlobals();
});

describe("vocabulary examples", () => {
  const examples = () => <VocabularyExamples hanzi="学生" lessonId="dc2-ec1-l03" pronunciation={false} />;

  it("draws a word it already looked up in its first render", async () => {
    online();
    const first = render(examples());
    await screen.findByText("我是学生。");
    first.unmount();
    render(examples());
    expect(screen.getByText("我是学生。")).toBeTruthy();
  });

  it("looks a word up as it is pressed and reports its count on arrival", async () => {
    online();
    prefetchExamples("学生", "dc2-ec1-l03");
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    const onCount = vi.fn();
    render(<VocabularyExamples hanzi="学生" lessonId="dc2-ec1-l03" pronunciation={false} onCount={onCount} />);
    await screen.findByText("我是学生。");
    expect(onCount).toHaveBeenLastCalledWith(1);
  });

  it("forgets its copies when the source cache is cleared", async () => {
    online();
    const first = render(examples());
    await screen.findByText("我是学生。");
    first.unmount();
    await clearSourceCache();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    render(examples());
    expect(screen.queryByText("我是学生。")).toBeNull();
  });
});
