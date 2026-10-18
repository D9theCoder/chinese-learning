// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SearchPage } from "@/components/vocabulary/SearchPage";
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
  it("does not request results while the learner is only typing", () => {
    nav.params = new URLSearchParams();
    const calls = stubSearch();
    render(<SearchPage />);
    fireEvent.change(screen.getByRole("textbox", { name: "Search term" }), {
      target: { value: "你" },
    });
    expect(calls).toHaveLength(0);
  });

  it("drops a stale response once the submitted search changes", async () => {
    nav.params = new URLSearchParams("q=ni&kind=grammar");
    const calls = stubSearch();
    const { rerender } = render(<SearchPage />);
    await waitFor(() => expect(calls).toHaveLength(1));
    nav.params = new URLSearchParams("q=hao&kind=grammar");
    rerender(<SearchPage />);
    await waitFor(() => expect(calls).toHaveLength(2));
    calls[1].resolve(ok([grammarEntry("fresh-marker")]));
    expect(await screen.findByText("fresh-marker")).toBeTruthy();
    calls[0].resolve(ok([grammarEntry("stale-marker")]));
    await waitFor(() => expect(screen.queryByText("stale-marker")).toBeNull());
    expect(screen.getByText("fresh-marker")).toBeTruthy();
  });

  it("keeps the submitted term after a failed request and retries the same query", async () => {
    nav.params = new URLSearchParams("q=ni&kind=grammar");
    const calls = stubSearch();
    render(<SearchPage />);
    await waitFor(() => expect(calls).toHaveLength(1));
    calls[0].resolve(new Response("", { status: 500 }));
    expect(
      await screen.findByText("Search needs a connection. Reconnect and try again."),
    ).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "Search term" }) as HTMLInputElement).value).toBe("ni");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1].q).toBe("ni");
  });
});
