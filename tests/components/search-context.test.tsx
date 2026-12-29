// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SearchPage } from "@/components/vocabulary/SearchPage";
import { loadBrowserSearch } from "@/lib/corpus/browser-search.client";
import { clearSourceCache } from "@/lib/storage/source-cache";

const nav = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
  push: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/vocabulary",
  useSearchParams: () => nav.params,
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
}));

type PendingSearch = { q: string; resolve: (response: Response) => void };

function stubSearch() {
  const calls: PendingSearch[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (url: string) =>
        new Promise<Response>((resolve) => {
          // The search index never arrives here: these tests are about the server's answers.
          if (url.startsWith("/api/corpus/search/index")) return;
          const q = new URL(url, "http://app.test").searchParams.get("q") ?? "";
          calls.push({ q, resolve });
        }),
    ),
  );
  return calls;
}

function ok(data: unknown) {
  return new Response(JSON.stringify({ data, corpus_revision: "a".repeat(64) }), {
    status: 200,
  });
}

function grammarEntry(marker: string) {
  return {
    id: `dc2-ec1-l04-g-${marker}`,
    index_type: "grammar",
    lesson_number: 4,
    section_id: "dc2-ec1-l04-s02",
    topic_en: marker,
  };
}

afterEach(async () => {
  cleanup();
  await clearSourceCache();
  vi.unstubAllGlobals();
  nav.params = new URLSearchParams();
  nav.replace.mockClear();
  nav.push.mockClear();
});

describe("URL-backed source search", () => {
  it("waits for a pause and a searchable term before searching as you type", () => {
    vi.useFakeTimers();
    nav.params = new URLSearchParams();
    window.history.replaceState(null, "", "/vocabulary");
    const replaceState = vi.spyOn(window.history, "replaceState");
    const calls = stubSearch();
    render(<SearchPage />);
    const field = screen.getByRole("searchbox", { name: "Search term" });
    fireEvent.change(field, { target: { value: "n" } });
    act(() => vi.advanceTimersByTime(400));
    expect(replaceState).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: "你" } });
    act(() => vi.advanceTimersByTime(299));
    expect(replaceState).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(replaceState).toHaveBeenCalledWith(null, "", "/vocabulary?q=%E4%BD%A0");
    expect(calls).toHaveLength(0);
    replaceState.mockRestore();
    vi.useRealTimers();
    window.history.replaceState(null, "", "/");
  });

  it("detects the search language and requests every result kind", async () => {
    nav.params = new URLSearchParams("q=学习");
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.startsWith("/api/corpus/search/index")) return new Response("", { status: 503 });
      urls.push(url);
      return ok([]);
    }));
    render(<SearchPage />);
    await waitFor(() => expect(urls.length).toBeGreaterThan(0));
    const query = new URL(urls[0], "http://app.test").searchParams;
    expect(query.get("kind")).toBe("all");
    expect(query.get("language")).toBe("hanzi");
    expect(await screen.findByText("No matches")).toBeTruthy();
  });

  it("shows grammar results as cards without field labels and counts them in tabs", async () => {
    nav.params = new URLSearchParams("q=marker");
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.startsWith("/api/corpus/search/index") ? new Response("", { status: 503 }) : ok([grammarEntry("marker one")])));
    render(<SearchPage />);
    expect(await screen.findByText("1 result")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Grammar 1" })).toBeTruthy();
    expect((screen.getByRole("tab", { name: "Vocabulary 0" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText(/Lesson number/u)).toBeNull();
    expect(screen.getAllByText("marker").some((node) => node.tagName === "MARK")).toBe(true);
  });

  it("drops a stale response once the submitted search changes", async () => {
    nav.params = new URLSearchParams("q=ni");
    const calls = stubSearch();
    const { rerender } = render(<SearchPage />);
    await waitFor(() => expect(calls).toHaveLength(1));
    nav.params = new URLSearchParams("q=hao");
    rerender(<SearchPage />);
    await waitFor(() => expect(calls).toHaveLength(2));
    calls[1].resolve(ok([grammarEntry("fresh-marker")]));
    expect(await screen.findByText("fresh-marker")).toBeTruthy();
    calls[0].resolve(ok([grammarEntry("stale-marker")]));
    await waitFor(() => expect(screen.queryByText("stale-marker")).toBeNull());
    expect(screen.getByText("fresh-marker")).toBeTruthy();
  });

  it("keeps the submitted term after a failed request and retries the same query", async () => {
    nav.params = new URLSearchParams("q=ni");
    const calls = stubSearch();
    render(<SearchPage />);
    await waitFor(() => expect(calls).toHaveLength(1));
    calls[0].resolve(new Response("", { status: 500 }));
    expect(
      await screen.findByText("Search needs a connection. Reconnect and try again."),
    ).toBeTruthy();
    expect((screen.getByRole("searchbox", { name: "Search term" }) as HTMLInputElement).value).toBe("ni");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1].q).toBe("ni");
  });

  it("answers from this device once the index is here, without asking the server", async () => {
    const entry = { ...grammarEntry("marker one"), id: "dc2-ec1-l04-g001", topic_zh: "想" };
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      urls.push(url);
      return ok([{ bookId: "dc2-ec1", documents: { vocabulary: [], grammar: [{ entry, extras: {} }], sentences: [] } }]);
    }));
    const { rerender } = render(<SearchPage />);
    await waitFor(() => expect(urls).toHaveLength(1));
    await act(() => loadBrowserSearch("en"));
    nav.params = new URLSearchParams("q=marker");
    rerender(<SearchPage />);
    // In the same render: no skeleton, no request.
    expect(screen.getByText("1 result")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Grammar 1" })).toBeTruthy();
    expect(urls).toHaveLength(1);
  });
});
