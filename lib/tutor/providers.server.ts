import "server-only";
import { readSse } from "./sse";
import { createThinkSplitter } from "./sse";
import { buildSystemPrompt } from "./system-prompt";
import { codexBaseUrl, codexClientVersion, codexHeaders, fallbackCodexModels } from "./chatgpt-auth.server";
import type { ApiKeyCredential, ChatGptCredential, Credential } from "./vault.server";
import { limits, type ChatEvent, type Effort, type ModelInfo, type StudyContext, type WireMessage } from "./types";

export class ProviderError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
    this.name = "ProviderError";
  }
}

type Fetcher = typeof fetch;
type Attempt = { body: Record<string, unknown>; note?: string };

/** OpenAI-style endpoints are used exactly as configured (they already carry
 * their version path, such as /v1 or /api/v1). Anthropic endpoints get /v1. */
export function endpoint(credential: ApiKeyCredential, path: string): string {
  const base = credential.baseUrl.replace(/\/+$/, "");
  if (credential.protocol === "anthropic") {
    return `${/\/v\d+$/.test(base) ? base : `${base}/v1`}${path}`;
  }
  return `${base}${path}`;
}

export function normalizeBaseUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new ProviderError("Enter a full endpoint URL, such as https://api.openai.com/v1.", 400);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new ProviderError("The endpoint must use https:// (or http:// for a local server).", 400);
  }
  if (url.username || url.password) throw new ProviderError("Put the API key in its own field, not in the URL.", 400);
  url.hash = "";
  url.search = "";
  return url.toString().replace(/\/+$/, "");
}

function authHeaders(credential: ApiKeyCredential): Record<string, string> {
  if (credential.protocol === "anthropic") {
    return { "x-api-key": credential.apiKey, "anthropic-version": "2023-06-01" };
  }
  return { Authorization: `Bearer ${credential.apiKey}` };
}

/** Removes anything that looks like a credential from provider error text:
 * the key itself, masked echoes such as "sk-ab****yz", and bearer tokens. */
export function redactSecrets(text: string, secrets: string[] = []): string {
  let result = text;
  for (const secret of secrets) {
    if (secret && secret.length >= 6) result = result.split(secret).join("[redacted]");
  }
  return result
    .replace(/\b(?:sk|pk|rk|key|sess|org|proj)[-_][\w*.-]{3,}[\w*]/gi, "[redacted]")
    .replace(/[\w.-]*\*{3,}(?:[\w.*-]*[\w*])?/g, "[redacted]")
    .replace(/\bBearer\s+[\w.~+/=-]+/gi, "Bearer [redacted]")
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[redacted]");
}

function secretsOf(credential: Credential): string[] {
  return credential.kind === "api-key" ? [credential.apiKey] : [credential.accessToken, credential.refreshToken];
}

async function failure(response: Response, secrets: string[] = []): Promise<ProviderError> {
  let detail = "";
  try {
    const text = (await response.text()).slice(0, 4000);
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string } | string; message?: string; detail?: string };
      detail =
        (typeof parsed.error === "string" ? parsed.error : parsed.error?.message) ?? parsed.message ?? parsed.detail ?? "";
    } catch {
      detail = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    }
  } catch {
    // Body unreadable: report the status alone.
  }
  detail = redactSecrets(detail, secrets).slice(0, 300);
  const status = response.status;
  const lead =
    status === 401 || status === 403
      ? "The provider rejected the credentials"
      : status === 404
        ? "The endpoint or model was not found; check the endpoint URL and model name"
        : status === 429
          ? "The provider is rate limiting requests or the quota is used up"
          : status >= 500
            ? "The provider had a server error"
            : "The provider rejected the request";
  return new ProviderError(`${lead} (status ${status})${detail ? `: ${detail}` : "."}`, status === 401 || status === 403 ? 401 : 502);
}

const nonChatModel = /(embed|tts|whisper|dall-e|moderation|transcribe|realtime|davinci|babbage|^image|gpt-image|sora|rerank)/i;

export async function listModels(
  credential: Credential,
  fetcher: Fetcher = fetch,
): Promise<ModelInfo[]> {
  if (credential.kind === "chatgpt") return listCodexModels(credential, fetcher);
  const url =
    credential.protocol === "anthropic" ? endpoint(credential, "/models?limit=1000") : endpoint(credential, "/models");
  const response = await fetcher(url, { headers: authHeaders(credential), signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw await failure(response, secretsOf(credential));
  const body = (await response.json().catch(() => ({}))) as { data?: { id?: string; display_name?: string; name?: string }[]; models?: { id?: string; display_name?: string; name?: string }[] };
  const rows = body.data ?? body.models ?? [];
  const models = rows
    .map((row) => ({ id: String(row.id ?? row.name ?? ""), label: row.display_name }))
    .filter((row) => row.id && !nonChatModel.test(row.id));
  const unique = [...new Map(models.map((model) => [model.id, model])).values()];
  return credential.protocol === "anthropic" ? unique : unique.sort((a, b) => a.id.localeCompare(b.id));
}

async function listCodexModels(credential: ChatGptCredential, fetcher: Fetcher): Promise<ModelInfo[]> {
  try {
    const response = await fetcher(`${codexBaseUrl}/models?client_version=${codexClientVersion}`, {
      headers: codexHeaders(credential),
      signal: AbortSignal.timeout(20_000),
    });
    if (response.ok) {
      const body = (await response.json()) as { models?: { slug?: string; display_name?: string; priority?: number }[] };
      const models = (body.models ?? [])
        .filter((model) => model.slug)
        .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0))
        .map((model) => ({ id: String(model.slug), label: model.display_name }));
      if (models.length) return models;
    } else if (response.status === 401 || response.status === 403) {
      throw await failure(response, secretsOf(credential));
    }
  } catch (error) {
    if (error instanceof ProviderError) throw error;
  }
  return fallbackCodexModels.map((id) => ({ id }));
}

/** Keeps the newest images and replaces older ones with a short note, so long
 * conversations stay within request-size limits. */
export function pruneImages(messages: WireMessage[], keep: number = limits.imagesSent): WireMessage[] {
  let remaining = keep;
  const result: WireMessage[] = [];
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index];
    const parts = [...message.parts]
      .reverse()
      .map((part) => {
        if (part.type !== "image") return part;
        if (remaining > 0) {
          remaining--;
          return part;
        }
        return { type: "text" as const, text: "[An image shared earlier in the conversation.]" };
      })
      .reverse();
    result.unshift({ ...message, parts });
  }
  return result;
}

function textOf(message: WireMessage): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n\n");
}

const dataUrl = (part: { mediaType: string; data: string }) => `data:${part.mediaType};base64,${part.data}`;

function chatCompletionsMessages(system: string, messages: WireMessage[]) {
  return [
    { role: "system", content: system },
    ...messages.map((message) => {
      if (message.role === "assistant" || message.parts.every((part) => part.type === "text")) {
        return { role: message.role, content: textOf(message) };
      }
      return {
        role: "user",
        content: message.parts.map((part) =>
          part.type === "text" ? { type: "text", text: part.text } : { type: "image_url", image_url: { url: dataUrl(part) } },
        ),
      };
    }),
  ];
}

function responsesInput(messages: WireMessage[]) {
  return messages.map((message) =>
    message.role === "assistant"
      ? { role: "assistant", content: [{ type: "output_text", text: textOf(message) }] }
      : {
          role: "user",
          content: message.parts.map((part) =>
            part.type === "text" ? { type: "input_text", text: part.text } : { type: "input_image", image_url: dataUrl(part) },
          ),
        },
  );
}

function anthropicMessages(messages: WireMessage[]) {
  return messages.map((message) => ({
    role: message.role,
    content: message.parts.map((part) =>
      part.type === "text"
        ? { type: "text", text: part.text }
        : { type: "image", source: { type: "base64", media_type: part.mediaType, data: part.data } },
    ),
  }));
}

const openAiEffort: Record<Exclude<Effort, "auto">, string> = {
  minimal: "minimal",
  low: "low",
  medium: "medium",
  high: "high",
  max: "xhigh",
};
const anthropicEffort: Record<Exclude<Effort, "auto">, string> = {
  minimal: "low",
  low: "low",
  medium: "medium",
  high: "high",
  max: "max",
};
const thinkingBudget: Record<Effort, number> = { auto: 8000, minimal: 1024, low: 2048, medium: 8000, high: 16000, max: 32000 };
const fallbackNote = "This model does not accept the selected reasoning setting, so the reply uses its default.";

export function buildAttempts(
  credential: Credential,
  model: string,
  effort: Effort,
  messages: WireMessage[],
  context?: StudyContext,
): Attempt[] {
  const system = buildSystemPrompt(context);
  const pruned = pruneImages(messages);
  if (credential.kind === "chatgpt" || credential.protocol === "openai-responses") {
    const base = {
      model,
      instructions: system,
      input: responsesInput(pruned),
      stream: true,
      store: false,
      ...(credential.kind === "chatgpt" ? { include: ["reasoning.encrypted_content"] } : {}),
    };
    const attempts: Attempt[] = [];
    if (effort !== "auto") {
      attempts.push({ body: { ...base, reasoning: { effort: openAiEffort[effort], summary: "auto" } } });
      if (effort === "max") attempts.push({ body: { ...base, reasoning: { effort: "high", summary: "auto" } }, note: fallbackNote });
    }
    attempts.push({ body: { ...base, reasoning: { summary: "auto" } }, note: effort === "auto" ? undefined : fallbackNote });
    attempts.push({ body: base, note: effort === "auto" ? undefined : fallbackNote });
    return attempts;
  }
  if (credential.protocol === "openai-chat") {
    const base = {
      model,
      messages: chatCompletionsMessages(system, pruned),
      stream: true,
      stream_options: { include_usage: true },
    };
    if (effort === "auto") return [{ body: base }];
    const attempts: Attempt[] = [{ body: { ...base, reasoning_effort: openAiEffort[effort] } }];
    if (effort === "max") attempts.push({ body: { ...base, reasoning_effort: "high" }, note: fallbackNote });
    attempts.push({ body: base, note: fallbackNote });
    return attempts;
  }
  const base = { model, system, messages: anthropicMessages(pruned), stream: true };
  return [
    {
      body: {
        ...base,
        max_tokens: 32_000,
        thinking: { type: "adaptive", display: "summarized" },
        ...(effort === "auto" ? {} : { output_config: { effort: anthropicEffort[effort] } }),
      },
    },
    {
      body: {
        ...base,
        max_tokens: thinkingBudget[effort] + 8192,
        thinking: { type: "enabled", budget_tokens: thinkingBudget[effort] },
      },
    },
    { body: { ...base, max_tokens: 8192 }, note: "This model does not support visible reasoning, so the reply has none." },
  ];
}

function requestFor(credential: Credential): { url: string; headers: Record<string, string> } {
  if (credential.kind === "chatgpt") {
    return { url: `${codexBaseUrl}/responses`, headers: codexHeaders(credential) };
  }
  const path =
    credential.protocol === "anthropic" ? "/messages" : credential.protocol === "openai-chat" ? "/chat/completions" : "/responses";
  return { url: endpoint(credential, path), headers: authHeaders(credential) };
}

export async function* streamChat(
  credential: Credential,
  model: string,
  effort: Effort,
  messages: WireMessage[],
  context: StudyContext | undefined,
  signal: AbortSignal,
  fetcher: Fetcher = fetch,
): AsyncGenerator<ChatEvent> {
  const attempts = buildAttempts(credential, model, effort, messages, context);
  const { url, headers } = requestFor(credential);
  let response: Response | null = null;
  for (const [index, attempt] of attempts.entries()) {
    response = await fetcher(url, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify(attempt.body),
      signal,
    });
    if (response.ok) {
      if (attempt.note && index > 0) yield { type: "notice", message: attempt.note };
      break;
    }
    // Retry with simpler reasoning settings only for request-shape errors.
    if ((response.status === 400 || response.status === 422) && index < attempts.length - 1) {
      await response.body?.cancel().catch(() => {});
      continue;
    }
    throw await failure(response, secretsOf(credential));
  }
  if (!response?.ok || !response.body) throw new ProviderError("The provider returned an empty response.");
  const events =
    credential.kind === "chatgpt" || credential.protocol === "openai-responses"
      ? parseResponses(response.body)
      : credential.protocol === "openai-chat"
        ? parseChatCompletions(response.body)
        : parseAnthropic(response.body, model);
  const secrets = secretsOf(credential);
  for await (const event of events) {
    yield event.type === "error" ? { type: "error", message: redactSecrets(event.message, secrets) } : event;
  }
}

type Json = Record<string, unknown>;
const parse = (data: string): Json | null => {
  try {
    return JSON.parse(data) as Json;
  } catch {
    return null;
  }
};
const str = (value: unknown) => (typeof value === "string" ? value : "");

export async function* parseChatCompletions(body: ReadableStream<Uint8Array>): AsyncGenerator<ChatEvent> {
  const split = createThinkSplitter();
  let stopReason: string | undefined;
  for await (const message of readSse(body)) {
    if (message.data === "[DONE]") break;
    const chunk = parse(message.data);
    if (!chunk) continue;
    const error = chunk.error as Json | undefined;
    if (error) {
      yield { type: "error", message: str(error.message) || "The provider stopped the reply." };
      return;
    }
    const usage = chunk.usage as Json | undefined;
    if (usage) {
      const details = usage.completion_tokens_details as Json | undefined;
      yield {
        type: "usage",
        inputTokens: Number(usage.prompt_tokens) || undefined,
        outputTokens: Number(usage.completion_tokens) || undefined,
        reasoningTokens: Number(details?.reasoning_tokens) || undefined,
      };
    }
    const choice = (chunk.choices as Json[] | undefined)?.[0];
    if (!choice) continue;
    const delta = (choice.delta ?? {}) as Json;
    const raw = str(delta.reasoning_content) || str(delta.reasoning) || str(delta.thinking);
    if (raw) yield { type: "reasoning", kind: "raw", delta: raw };
    const content = str(delta.content);
    if (content) {
      const { reasoning, text } = split(content);
      if (reasoning) yield { type: "reasoning", kind: "raw", delta: reasoning };
      if (text) yield { type: "text", delta: text };
    }
    if (choice.finish_reason) stopReason = String(choice.finish_reason);
  }
  if (stopReason === "length") yield { type: "notice", message: "The reply reached the model's length limit." };
  if (stopReason === "content_filter") yield { type: "notice", message: "The provider's content filter stopped the reply." };
  yield { type: "done", stopReason };
}

export async function* parseResponses(body: ReadableStream<Uint8Array>): AsyncGenerator<ChatEvent> {
  let summaryParts = 0;
  let stopReason: string | undefined;
  for await (const message of readSse(body)) {
    if (message.data === "[DONE]") break;
    const event = parse(message.data);
    if (!event) continue;
    const type = str(event.type) || message.event || "";
    switch (type) {
      case "response.output_text.delta":
        if (str(event.delta)) yield { type: "text", delta: str(event.delta) };
        break;
      case "response.reasoning_text.delta":
        if (str(event.delta)) yield { type: "reasoning", kind: "raw", delta: str(event.delta) };
        break;
      case "response.reasoning_summary_part.added":
        if (summaryParts++ > 0) yield { type: "reasoning", kind: "summary", delta: "\n\n" };
        break;
      case "response.reasoning_summary_text.delta":
        if (str(event.delta)) yield { type: "reasoning", kind: "summary", delta: str(event.delta) };
        break;
      case "response.completed":
      case "response.incomplete": {
        const response = (event.response ?? {}) as Json;
        const usage = response.usage as Json | undefined;
        if (usage) {
          const details = usage.output_tokens_details as Json | undefined;
          yield {
            type: "usage",
            inputTokens: Number(usage.input_tokens) || undefined,
            outputTokens: Number(usage.output_tokens) || undefined,
            reasoningTokens: Number(details?.reasoning_tokens) || undefined,
          };
        }
        if (type === "response.incomplete") {
          const reason = str((response.incomplete_details as Json | undefined)?.reason);
          stopReason = reason || "incomplete";
          yield {
            type: "notice",
            message: reason === "max_output_tokens" ? "The reply reached the model's length limit." : "The provider ended the reply early.",
          };
        } else {
          stopReason = "completed";
        }
        break;
      }
      case "response.failed": {
        const error = ((event.response as Json | undefined)?.error ?? {}) as Json;
        yield { type: "error", message: str(error.message) || "The provider could not finish the reply." };
        return;
      }
      case "error":
        yield { type: "error", message: str(event.message) || str((event.error as Json | undefined)?.message) || "The provider stopped the reply." };
        return;
    }
  }
  yield { type: "done", stopReason };
}

export async function* parseAnthropic(body: ReadableStream<Uint8Array>, model: string): AsyncGenerator<ChatEvent> {
  // Claude models return summarized thinking; other Anthropic-compatible
  // hosts generally stream the model's raw reasoning in thinking blocks.
  const kind = /claude/i.test(model) ? "summary" : "raw";
  let inputTokens: number | undefined;
  let stopReason: string | undefined;
  let thinkingBlocks = 0;
  for await (const message of readSse(body)) {
    const event = parse(message.data);
    if (!event) continue;
    switch (str(event.type) || message.event) {
      case "message_start": {
        const usage = ((event.message as Json | undefined)?.usage ?? {}) as Json;
        inputTokens = Number(usage.input_tokens) || undefined;
        break;
      }
      case "content_block_start": {
        const block = (event.content_block ?? {}) as Json;
        if (block.type === "thinking" && thinkingBlocks++ > 0) yield { type: "reasoning", kind, delta: "\n\n" };
        break;
      }
      case "content_block_delta": {
        const delta = (event.delta ?? {}) as Json;
        if (delta.type === "text_delta" && str(delta.text)) yield { type: "text", delta: str(delta.text) };
        if (delta.type === "thinking_delta" && str(delta.thinking)) yield { type: "reasoning", kind, delta: str(delta.thinking) };
        break;
      }
      case "message_delta": {
        const delta = (event.delta ?? {}) as Json;
        if (delta.stop_reason) stopReason = String(delta.stop_reason);
        const usage = (event.usage ?? {}) as Json;
        yield { type: "usage", inputTokens, outputTokens: Number(usage.output_tokens) || undefined };
        break;
      }
      case "error": {
        const error = (event.error ?? {}) as Json;
        yield { type: "error", message: str(error.message) || "The provider stopped the reply." };
        return;
      }
    }
  }
  if (stopReason === "max_tokens") yield { type: "notice", message: "The reply reached the model's length limit." };
  if (stopReason === "refusal") yield { type: "notice", message: "The model declined to continue this reply." };
  yield { type: "done", stopReason };
}
