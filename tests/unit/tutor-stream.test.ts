import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createThinkSplitter, readSse } from "@/lib/tutor/sse";
import { codexClientVersion } from "@/lib/tutor/chatgpt-auth.server";
import {
  buildAttempts,
  endpoint,
  listModels,
  normalizeBaseUrl,
  parseAnthropic,
  parseChatCompletions,
  parseResponses,
  pruneImages,
  redactSecrets,
  streamChat,
} from "@/lib/tutor/providers.server";
import type { ApiKeyCredential, ChatGptCredential } from "@/lib/tutor/vault.server";
import { limits, type ChatEvent, type WireMessage } from "@/lib/tutor/types";

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

function sse(events: unknown[], options: { named?: boolean; done?: boolean } = {}): string[] {
  const frames = events.map((event) => {
    const data = `data: ${JSON.stringify(event)}\n\n`;
    const type = (event as { type?: string }).type;
    return options.named && type ? `event: ${type}\n${data}` : data;
  });
  if (options.done) frames.push("data: [DONE]\n\n");
  return frames;
}

async function collect(generator: AsyncGenerator<ChatEvent>): Promise<ChatEvent[]> {
  const events: ChatEvent[] = [];
  for await (const event of generator) events.push(event);
  return events;
}

const text = (events: ChatEvent[]) => events.flatMap((event) => (event.type === "text" ? [event.delta] : [])).join("");
const reasoning = (events: ChatEvent[], kind: "raw" | "summary") =>
  events.flatMap((event) => (event.type === "reasoning" && event.kind === kind ? [event.delta] : [])).join("");

const openAi: ApiKeyCredential = { kind: "api-key", protocol: "openai-chat", baseUrl: "https://api.example.com/v1", apiKey: "sk-test" };
const responses: ApiKeyCredential = { ...openAi, protocol: "openai-responses" };
const anthropic: ApiKeyCredential = { kind: "api-key", protocol: "anthropic", baseUrl: "https://api.anthropic.com", apiKey: "sk-ant" };
const chatgpt: ChatGptCredential = { kind: "chatgpt", accessToken: "at", refreshToken: "rt", accountId: "acct", expiresAt: Date.now() + 3_600_000 };
const question: WireMessage[] = [{ role: "user", parts: [{ type: "text", text: "你好 means?" }] }];

describe("server-sent events reader", () => {
  it("joins frames split across chunks and line endings", async () => {
    const messages = [];
    for await (const message of readSse(streamOf(["event: a\r", "\ndata: {\"x\"", ":1}\r\n\r\n: comment\n", "data: two\ndata: lines\n\n", "data: tail"]))) {
      messages.push(message);
    }
    expect(messages).toEqual([
      { event: "a", data: '{"x":1}' },
      { event: undefined, data: "two\nlines" },
      { event: undefined, data: "tail" },
    ]);
  });

  it("decodes multi-byte characters split between chunks", async () => {
    const bytes = new TextEncoder().encode("data: 学习\n\n");
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 8));
        controller.enqueue(bytes.slice(8));
        controller.close();
      },
    });
    const messages = [];
    for await (const message of readSse(stream)) messages.push(message);
    expect(messages[0].data).toBe("学习");
  });
});

describe("inline think tags", () => {
  it("moves a leading <think> block into raw reasoning, even when tags are split", () => {
    const split = createThinkSplitter();
    const parts = ["<thi", "nk>Consider 了", " usage</th", "ink>\n\nAnswer", " here"].map(split);
    expect(parts.map((part) => part.reasoning).join("")).toBe("Consider 了 usage");
    expect(parts.map((part) => part.text).join("")).toBe("Answer here");
  });

  it("leaves ordinary content alone", () => {
    const split = createThinkSplitter();
    expect(split("Hello <think> is a tag")).toEqual({ reasoning: "", text: "Hello <think> is a tag" });
  });
});

describe("provider stream parsers", () => {
  it("reads chat completions content, raw reasoning fields and usage", async () => {
    const events = await collect(
      parseChatCompletions(
        streamOf(
          sse(
            [
              { choices: [{ delta: { reasoning_content: "Think " } }] },
              { choices: [{ delta: { reasoning: "more." } }] },
              { choices: [{ delta: { content: "你好" } }] },
              { choices: [{ delta: { content: " (nǐ hǎo)" }, finish_reason: "length" }] },
              { choices: [], usage: { prompt_tokens: 10, completion_tokens: 5, completion_tokens_details: { reasoning_tokens: 3 } } },
            ],
            { done: true },
          ),
        ),
      ),
    );
    expect(reasoning(events, "raw")).toBe("Think more.");
    expect(text(events)).toBe("你好 (nǐ hǎo)");
    expect(events).toContainEqual({ type: "usage", inputTokens: 10, outputTokens: 5, reasoningTokens: 3 });
    expect(events).toContainEqual({ type: "notice", message: "The reply reached the model's length limit." });
    expect(events.at(-1)).toEqual({ type: "done", stopReason: "length" });
  });

  it("separates Responses raw reasoning from reasoning summaries", async () => {
    const events = await collect(
      parseResponses(
        streamOf(
          sse(
            [
              { type: "response.reasoning_summary_part.added", item_id: "rs_1", summary_index: 0 },
              { type: "response.reasoning_summary_text.delta", item_id: "rs_1", summary_index: 0, delta: "Plan." },
              { type: "response.reasoning_summary_text.done", item_id: "rs_1", summary_index: 0, text: "Plan." },
              { type: "response.reasoning_summary_part.added", item_id: "rs_1", summary_index: 1 },
              { type: "response.reasoning_summary_text.delta", item_id: "rs_1", summary_index: 1, delta: "Check." },
              { type: "response.reasoning_text.delta", delta: "raw step" },
              { type: "response.output_text.delta", delta: "Answer" },
              { type: "response.completed", response: { usage: { input_tokens: 4, output_tokens: 2, output_tokens_details: { reasoning_tokens: 1 } } } },
            ],
            { named: true },
          ),
        ),
      ),
    );
    expect(reasoning(events, "summary")).toBe("Plan.\n\nCheck.");
    expect(reasoning(events, "raw")).toBe("raw step");
    expect(text(events)).toBe("Answer");
    expect(events.at(-1)).toEqual({ type: "done", stopReason: "completed" });
  });

  it("shows Responses reasoning that only arrives when the item finishes", async () => {
    const item = { type: "reasoning", id: "rs_1", summary: [{ text: "Plan." }, { text: "Check." }], content: [{ text: "raw step" }] };
    const events = await collect(
      parseResponses(
        streamOf(
          sse([
            { type: "response.reasoning_summary_text.done", item_id: "rs_1", summary_index: 0, text: "Plan." },
            { type: "response.output_item.done", item },
            { type: "response.output_text.delta", delta: "Answer" },
            { type: "response.completed", response: {} },
          ]),
        ),
      ),
    );
    expect(reasoning(events, "summary")).toBe("Plan.\n\nCheck.");
    expect(reasoning(events, "raw")).toBe("raw step");
    expect(text(events)).toBe("Answer");
  });

  it("reports a failed Responses stream as an error", async () => {
    const events = await collect(parseResponses(streamOf(sse([{ type: "response.failed", response: { error: { message: "quota" } } }]))));
    expect(events).toEqual([{ type: "error", message: "quota" }]);
  });

  it("labels Claude thinking as a summary and other Anthropic-compatible thinking as raw", async () => {
    const frames = sse([
      { type: "message_start", message: { usage: { input_tokens: 7 } } },
      { type: "content_block_start", content_block: { type: "thinking" } },
      { type: "content_block_delta", delta: { type: "thinking_delta", thinking: "Reason" } },
      { type: "content_block_start", content_block: { type: "text" } },
      { type: "content_block_delta", delta: { type: "text_delta", text: "好" } },
      { type: "message_delta", delta: { stop_reason: "refusal" }, usage: { output_tokens: 3 } },
    ]);
    const claude = await collect(parseAnthropic(streamOf(frames), "claude-opus-5-5"));
    expect(reasoning(claude, "summary")).toBe("Reason");
    expect(text(claude)).toBe("好");
    expect(claude).toContainEqual({ type: "usage", inputTokens: 7, outputTokens: 3 });
    expect(claude).toContainEqual({ type: "notice", message: "The model declined to continue this reply." });
    const other = await collect(parseAnthropic(streamOf(frames), "deepseek-reasoner"));
    expect(reasoning(other, "raw")).toBe("Reason");
  });
});

describe("request building", () => {
  it("keeps OpenAI paths as configured and adds /v1 for Anthropic", () => {
    expect(endpoint(openAi, "/models")).toBe("https://api.example.com/v1/models");
    expect(endpoint(anthropic, "/messages")).toBe("https://api.anthropic.com/v1/messages");
    expect(endpoint({ ...anthropic, baseUrl: "https://proxy.example/v1/" }, "/messages")).toBe("https://proxy.example/v1/messages");
    expect(endpoint({ ...openAi, baseUrl: "https://api.openai.com" }, "/models")).toBe("https://api.openai.com/v1/models");
    expect(endpoint({ ...openAi, baseUrl: "https://openrouter.ai/api/v1" }, "/models")).toBe("https://openrouter.ai/api/v1/models");
  });

  it("rejects endpoints that are not plain http(s) URLs or that embed credentials", () => {
    expect(normalizeBaseUrl(" https://api.openai.com/v1/?x=1#y ")).toBe("https://api.openai.com/v1");
    expect(() => normalizeBaseUrl("ftp://example.com")).toThrow(/https/);
    expect(() => normalizeBaseUrl("https://user:secret@example.com/v1")).toThrow(/API key/);
    expect(() => normalizeBaseUrl("not a url")).toThrow(/full endpoint/);
  });

  it("maps effort per protocol and falls back to simpler reasoning settings", () => {
    const chat = buildAttempts(openAi, "gpt-5.5", "xhigh", question);
    expect(chat.map((attempt) => attempt.body.reasoning_effort)).toEqual(["xhigh", "high", undefined]);
    expect((chat[0].body.messages as { role: string; content: string }[])[0].role).toBe("system");

    const responsesAttempts = buildAttempts(responses, "gpt-5.5", "low", question);
    expect(responsesAttempts.map((attempt) => attempt.body.reasoning)).toEqual([{ effort: "low", summary: "auto" }, { summary: "auto" }, undefined]);
    expect(responsesAttempts[0].body.store).toBe(false);
    expect(String(responsesAttempts[0].body.instructions)).toContain("Chinese");

    const claude = buildAttempts(anthropic, "claude-opus-5-5", "minimal", question);
    expect(claude[0].body.thinking).toEqual({ type: "adaptive", display: "summarized" });
    expect(claude[0].body.output_config).toEqual({ effort: "low" });
    expect(claude[1].body.thinking).toEqual({ type: "enabled", budget_tokens: 1024 });
    expect(claude[2].body.thinking).toBeUndefined();

    const codex = buildAttempts(chatgpt, "gpt-5.5", "auto", question);
    expect(codex[0].body.include).toEqual(["reasoning.encrypted_content"]);
    expect(codex[0].body.reasoning).toEqual({ summary: "auto" });
  });

  it("encodes images for each protocol", () => {
    const withImage: WireMessage[] = [{ role: "user", parts: [{ type: "image", mediaType: "image/jpeg", data: "QUJD" }, { type: "text", text: "Read this" }] }];
    const chat = buildAttempts(openAi, "m", "auto", withImage)[0].body.messages as { content: unknown }[];
    expect(chat[1].content).toEqual([{ type: "image_url", image_url: { url: "data:image/jpeg;base64,QUJD" } }, { type: "text", text: "Read this" }]);
    const input = buildAttempts(responses, "m", "auto", withImage)[0].body.input as { content: unknown }[];
    expect(input[0].content).toEqual([{ type: "input_image", image_url: "data:image/jpeg;base64,QUJD" }, { type: "input_text", text: "Read this" }]);
    const messages = buildAttempts(anthropic, "m", "auto", withImage)[0].body.messages as { content: unknown[] }[];
    expect(messages[0].content[0]).toEqual({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: "QUJD" } });
  });

  it("keeps only the newest images in long conversations", () => {
    const image = { type: "image" as const, mediaType: "image/png", data: "AA" };
    const older = Array.from({ length: limits.imagesSent }, () => image);
    const messages: WireMessage[] = [
      { role: "user", parts: [image, ...older.slice(1)] },
      { role: "assistant", parts: [{ type: "text", text: "ok" }] },
      { role: "user", parts: [image, image] },
    ];
    const pruned = pruneImages(messages);
    const kinds = pruned.flatMap((message) => message.parts.map((part) => part.type));
    expect(kinds.filter((kind) => kind === "image")).toHaveLength(limits.imagesSent);
    expect(pruned[0].parts[0].type).toBe("text");
    expect(pruned[2].parts.every((part) => part.type === "image")).toBe(true);
  });

  it("puts the study context after the stable instructions", () => {
    const body = buildAttempts(openAi, "m", "auto", question, { title: "Lesson 3", selection: "我们" })[0].body;
    const system = (body.messages as { content: string }[])[0].content;
    expect(system.indexOf("<study_context>")).toBeGreaterThan(system.indexOf("# Scope"));
    expect(system).toContain("Selected text:");
  });
});

describe("streamChat", () => {
  it("retries without reasoning settings after a 400 and tells the learner", async () => {
    const bodies: Record<string, unknown>[] = [];
    const fetcher = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      if (bodies.length === 1) return new Response(JSON.stringify({ error: { message: "reasoning_effort unsupported" } }), { status: 400 });
      return new Response(streamOf(sse([{ choices: [{ delta: { content: "OK" } }] }], { done: true })), { status: 200 });
    });
    const events = await collect(streamChat(openAi, "llama", "high", question, undefined, new AbortController().signal, fetcher as typeof fetch));
    expect(bodies[0].reasoning_effort).toBe("high");
    expect(bodies[1].reasoning_effort).toBeUndefined();
    expect(events[0].type).toBe("notice");
    expect(text(events)).toBe("OK");
    const headers = new Headers(fetcher.mock.calls[0][1]?.headers);
    expect(headers.get("authorization")).toBe("Bearer sk-test");
  });

  it("does not retry authentication failures and never echoes the key", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ error: { message: "Incorrect API key" } }), { status: 401 }));
    await expect(collect(streamChat(openAi, "m", "high", question, undefined, new AbortController().signal, fetcher as typeof fetch))).rejects.toThrow(
      /rejected the credentials \(status 401\): Incorrect API key/,
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("calls the Codex endpoint with the ChatGPT account headers", async () => {
    const fetcher = vi.fn(async () => new Response(streamOf(sse([{ type: "response.output_text.delta", delta: "Hi" }])), { status: 200 }));
    await collect(streamChat(chatgpt, "gpt-5.5", "auto", question, undefined, new AbortController().signal, fetcher as typeof fetch));
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://chatgpt.com/backend-api/codex/responses");
    const headers = new Headers(init.headers);
    expect(headers.get("chatgpt-account-id")).toBe("acct");
    expect(headers.get("authorization")).toBe("Bearer at");
  });
});

describe("listModels", () => {
  it("lists OpenAI-compatible chat models and drops non-chat ones", async () => {
    const fetcher = vi.fn(async () => Response.json({ data: [{ id: "gpt-5.5" }, { id: "text-embedding-3-large" }, { id: "gpt-4o" }, { id: "whisper-1" }] }));
    expect(await listModels(openAi, fetcher as typeof fetch)).toEqual([{ id: "gpt-4o" }, { id: "gpt-5.5" }]);
  });

  it("reads model lists in the other shapes compatible servers return", async () => {
    const shapes = [[{ id: "a" }], { models: [{ name: "models/a" }] }, { data: [{ model: "a" }] }];
    for (const shape of shapes) {
      const fetcher = vi.fn(async () => Response.json(shape));
      expect(await listModels(openAi, fetcher as typeof fetch)).toEqual([{ id: "a" }]);
    }
  });

  it("uses Anthropic's model list with display names", async () => {
    const fetcher = vi.fn(async () => Response.json({ data: [{ id: "claude-opus-5-5", display_name: "Claude Opus 5.5" }] }));
    expect(await listModels(anthropic, fetcher as typeof fetch)).toEqual([{ id: "claude-opus-5-5", label: "Claude Opus 5.5" }]);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.anthropic.com/v1/models?limit=1000");
    expect(new Headers(init.headers).get("x-api-key")).toBe("sk-ant");
  });

  it("asks the Codex models endpoint with the current client version", async () => {
    const fetcher = vi.fn(async () => Response.json({ models: [{ slug: "gpt-6.1-sol" }] }));
    expect(await listModels(chatgpt, fetcher as typeof fetch)).toEqual([{ id: "gpt-6.1-sol" }]);
    const [url] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://chatgpt.com/backend-api/codex/models?client_version=${codexClientVersion}`);
    expect(codexClientVersion).toBe("0.167.0");
  });

  it("falls back to known Codex models when the list is unavailable, and logs why", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetcher = vi.fn(async () => new Response("", { status: 500 }));
    const models = await listModels(chatgpt, fetcher as typeof fetch);
    expect(models.map((model) => model.id)).toContain("gpt-6.1-sol");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("fallback list"));
    warn.mockRestore();
    const listed = vi.fn(async () => Response.json({ models: [{ slug: "b", priority: 2 }, { slug: "a", display_name: "A", priority: 1 }] }));
    expect(await listModels(chatgpt, listed as typeof fetch)).toEqual([{ id: "a", label: "A" }, { id: "b", label: undefined }]);
    const levels = vi.fn(async () =>
      Response.json({ models: [{ slug: "c", supported_reasoning_levels: [{ effort: "low" }, { effort: "xhigh" }, "high"] }, { slug: "hidden", visibility: "hide" }] }),
    );
    expect(await listModels(chatgpt, levels as typeof fetch)).toEqual([{ id: "c", efforts: ["low", "xhigh", "high"] }]);
  });
});

describe("secret redaction", () => {
  it("removes keys, masked key echoes and tokens from provider errors", () => {
    expect(redactSecrets("Incorrect API key provided: sk-fake-************-key. See docs.")).toBe("Incorrect API key provided: [redacted]. See docs.");
    expect(redactSecrets("bad key abc123secretXYZ", ["abc123secretXYZ"])).toBe("bad key [redacted]");
    expect(redactSecrets("header Bearer eyJabc.def.ghi failed")).toBe("header Bearer [redacted] failed");
    expect(redactSecrets("model gpt-5.5 not found")).toBe("model gpt-5.5 not found");
  });

  it("scrubs masked keys that providers echo in error responses and stream errors", async () => {
    const rejected = vi.fn(async () => Response.json({ error: { message: "Incorrect API key provided: sk-tes**************1234." } }, { status: 401 }));
    await expect(collect(streamChat(openAi, "m", "auto", question, undefined, new AbortController().signal, rejected as typeof fetch))).rejects.toThrow(
      "The provider rejected the credentials (status 401): Incorrect API key provided: [redacted].",
    );
    const streamed = vi.fn(async () => new Response(streamOf(sse([{ error: { message: "key sk-test was revoked" } }])), { status: 200 }));
    const events = await collect(streamChat(openAi, "m", "auto", question, undefined, new AbortController().signal, streamed as typeof fetch));
    expect(events).toEqual([{ type: "error", message: "key [redacted] was revoked" }]);
  });
});
