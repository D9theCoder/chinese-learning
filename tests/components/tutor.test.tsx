// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { TutorSetting } from "@/components/settings/TutorSetting";
import { Tutor } from "@/components/tutor/Tutor";
import { TutorProvider } from "@/components/tutor/TutorProvider";
import { tutorDb } from "@/lib/tutor/store.client";
import { tutorPrefsKey } from "@/lib/tutor/prefs";

vi.mock("next/navigation", () => ({ usePathname: () => "/lessons/3" }));

function sseResponse(events: unknown[]) {
  const body = events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("");
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

beforeEach(async () => {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("760"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  localStorage.removeItem(tutorPrefsKey);
  await tutorDb.providers.clear();
  await tutorDb.threads.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderTutor() {
  return render(
    <TutorProvider>
      <Tutor />
    </TutorProvider>,
  );
}

async function addProvider() {
  await tutorDb.providers.add({
    id: "p1",
    label: "OpenAI",
    protocol: "openai-responses",
    baseUrl: "https://api.openai.com/v1",
    credential: "v1.sealed-credential",
    fingerprint: "abcd1234",
    models: [{ id: "gpt-5.5" }],
    enabled: ["gpt-5.5"],
    createdAt: "2026-11-06T00:00:00Z",
  });
}

describe("tutor panel", () => {
  it("asks the learner to connect a model before chatting", async () => {
    renderTutor();
    fireEvent.click(screen.getByRole("button", { name: "Open the Chinese tutor" }));
    const panel = await screen.findByRole("complementary", { name: "Chinese tutor" });
    expect(await within(panel).findByText("Connect a model to start")).toBeTruthy();
    expect(within(panel).getByRole("link", { name: "Set up the tutor" }).getAttribute("href")).toBe("/settings?section=tutor");
  });

  it("streams a reply with its reasoning and sends only the sealed credential", async () => {
    await addProvider();
    const fetchMock = vi.fn(async () =>
      sseResponse([
        { type: "reasoning", kind: "summary", delta: "Compare the two particles." },
        { type: "text", delta: "**了** marks change; " },
        { type: "text", delta: "过 marks experience." },
        { type: "done", stopReason: "completed" },
      ]),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderTutor();
    fireEvent.click(screen.getByRole("button", { name: "Open the Chinese tutor" }));
    const panel = await screen.findByRole("complementary", { name: "Chinese tutor" });
    const input = await within(panel).findByRole("textbox", { name: "Message the tutor" });
    fireEvent.change(input, { target: { value: "了 vs 过?" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await within(panel).findByText("marks change;", { exact: false });
    expect(within(panel).getByText("Reasoning summary")).toBeTruthy();
    expect(within(panel).getByText("Compare the two particles.")).toBeTruthy();
    expect(within(panel).getAllByText("了 vs 过?").length).toBeGreaterThan(0);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/tutor/chat");
    expect(new Headers(init.headers).get("x-tutor-client")).toBe("1");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ credential: "v1.sealed-credential", model: "gpt-5.5", effort: "auto" });
    expect(body.messages).toEqual([{ role: "user", parts: [{ type: "text", text: "了 vs 过?" }] }]);
    expect(body.context.path).toBe("/lessons/3");

    await waitFor(async () => {
      const [thread] = await tutorDb.threads.toArray();
      expect(thread.messages).toHaveLength(2);
      expect(thread.messages[1].reasoning).toEqual({ raw: "", summary: "Compare the two particles." });
    });
  });

  it("shows raw reasoning instead of the summary when the provider exposes both", async () => {
    await addProvider();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        sseResponse([
          { type: "reasoning", kind: "summary", delta: "Short summary" },
          { type: "reasoning", kind: "raw", delta: "Full chain of thought" },
          { type: "text", delta: "Answer" },
          { type: "done" },
        ]),
      ),
    );
    renderTutor();
    fireEvent.click(screen.getByRole("button", { name: "Open the Chinese tutor" }));
    const panel = await screen.findByRole("complementary", { name: "Chinese tutor" });
    fireEvent.click(await within(panel).findByRole("button", { name: "Correct my Chinese" }));
    await within(panel).findByText("Answer");
    expect(within(panel).getByText("Raw reasoning")).toBeTruthy();
    expect(within(panel).getByText("Full chain of thought")).toBeTruthy();
    expect(within(panel).queryByText("Short summary")).toBeNull();
  });

  it("keeps the reasoning record when the provider reasoned without sharing text", async () => {
    await addProvider();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        sseResponse([
          { type: "text", delta: "Answer" },
          { type: "usage", outputTokens: 200, reasoningTokens: 120 },
          { type: "done" },
        ]),
      ),
    );
    renderTutor();
    fireEvent.click(screen.getByRole("button", { name: "Open the Chinese tutor" }));
    const panel = await screen.findByRole("complementary", { name: "Chinese tutor" });
    fireEvent.click(await within(panel).findByRole("button", { name: "Correct my Chinese" }));
    expect(await within(panel).findByText("The model reasoned for 120 tokens, but the provider did not share a summary.")).toBeTruthy();
  });

  it("shows provider errors and offers a retry", async () => {
    await addProvider();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ error: "The provider rejected the credentials (status 401)." }, { status: 401 }))
      .mockResolvedValueOnce(sseResponse([{ type: "text", delta: "Recovered" }, { type: "done" }]));
    vi.stubGlobal("fetch", fetchMock);
    renderTutor();
    fireEvent.click(screen.getByRole("button", { name: "Open the Chinese tutor" }));
    const panel = await screen.findByRole("complementary", { name: "Chinese tutor" });
    fireEvent.click(await within(panel).findByRole("button", { name: "Help with my homework" }));
    expect(await within(panel).findByText("The provider rejected the credentials (status 401).")).toBeTruthy();
    fireEvent.click(await within(panel).findByRole("button", { name: "Retry" }));
    expect((await within(panel).findAllByText("Recovered")).length).toBeGreaterThan(0);
    const retried = JSON.parse(String((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body));
    expect(retried.messages).toHaveLength(1);
  });

  it("does not send while an input method is composing", async () => {
    await addProvider();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderTutor();
    fireEvent.click(screen.getByRole("button", { name: "Open the Chinese tutor" }));
    const input = await screen.findByRole("textbox", { name: "Message the tutor" });
    fireEvent.change(input, { target: { value: "ni" } });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renders the composer without a microphone or voice input control", async () => {
    await addProvider();
    renderTutor();
    fireEvent.click(screen.getByRole("button", { name: "Open the Chinese tutor" }));
    const panel = await screen.findByRole("complementary", { name: "Chinese tutor" });
    expect(await within(panel).findByRole("textbox", { name: "Message the tutor" })).toBeTruthy();
    expect(within(panel).getByRole("button", { name: "Attach images" })).toBeTruthy();
    expect(within(panel).getByRole("button", { name: "Send" })).toBeTruthy();
    expect(within(panel).queryByRole("button", { name: /voice input|microphone/i })).toBeNull();
  });
});

describe("tutor settings", () => {
  it("shows the signed-in ChatGPT account and signs it out", async () => {
    await tutorDb.providers.add({
      id: "c1",
      label: "ChatGPT",
      protocol: "chatgpt",
      baseUrl: "https://chatgpt.com/backend-api/codex",
      credential: "v1.sealed",
      fingerprint: "abcd1234",
      email: "learner@example.com",
      models: [],
      enabled: [],
      createdAt: "2026-11-06T00:00:00Z",
    });
    render(<TutorSetting />);
    expect(await screen.findByText("Signed in as learner@example.com")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sign in with ChatGPT" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("button", { name: "Sign in with ChatGPT" })).toBeTruthy();
    expect(await tutorDb.providers.count()).toBe(0);
  });
});

describe("tutor on Express world screens", () => {
  it("ignores Ctrl+/ and reads as closed while disabled", async () => {
    const { rerender } = render(
      <TutorProvider>
        <Tutor />
      </TutorProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open the Chinese tutor" }));
    expect(await screen.findByRole("complementary", { name: "Chinese tutor" })).toBeTruthy();
    rerender(
      <TutorProvider disabled>
        <Tutor />
      </TutorProvider>,
    );
    expect(screen.queryByRole("complementary", { name: "Chinese tutor" })).toBeNull();
    fireEvent.keyDown(window, { key: "/", ctrlKey: true });
    expect(screen.queryByRole("complementary", { name: "Chinese tutor" })).toBeNull();
  });
});
