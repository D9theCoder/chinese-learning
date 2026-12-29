import "server-only";
import { createThinkSplitter, readSse } from "./sse";
import { buildSystemPrompt } from "./system-prompt";
import { codexClientVersion, codexHeaders, fallbackCodexModels } from "./chatgpt-auth.server";
import type { ApiKeyCredential, ChatGptCredential, Credential } from "./vault.server";
import {
  codexBaseUrl,
  limits,
  reasoningLevels,
  textOf,
  type ChatEvent,
  type Effort,
  type ModelInfo,
  type Protocol,
  type ReasoningLevel,
  type StudyContext,
  type WireMessage,
} from "./types";

export class ProviderError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
    this.name = "ProviderError";
  }
}

type Fetcher = typeof fetch;
type Attempt = { body: Record<string, unknown>; note?: string };
type Json = Record<string, unknown>;

/**
 * One wire protocol. Everything that differs between providers lives here, so
 * a protocol changes in one place.
 */
type Adapter<C extends Credential> = {
  /** Where chat requests go and how they authenticate. */
  request(credential: C): { url: string; headers: Record<string, string> };
  /** Request bodies to try in order; later ones ask for less reasoning control. */
  attempts(model: string, effort: Effort, system: string, messages: WireMessage[]): Attempt[];
  parse(body: ReadableStream<Uint8Array>, model: string): AsyncGenerator<ChatEvent>;
  listModels(credential: C, fetcher: Fetcher): Promise<ModelInfo[]>;
};

/** Endpoints entered as a bare host get the conventional /v1 path; ones with a
 * path (such as /api/v1) are used exactly as configured. */
export function endpoint(credential: ApiKeyCredential, path: string): string {
  const base = credential.baseUrl.replace(/\/+$/, "");
  const hasPath = new URL(base).pathname.replace(/\/+$/, "") !== "";
  const versioned = credential.protocol === "anthropic" ? /\/v\d+$/.test(base) : hasPath;
  return `${versioned ? base : `${base}/v1`}${path}`;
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

/** A provider's error response as a learner-readable message, with secrets removed. */
export async function failure(response: Response, credential: Credential): Promise<ProviderError> {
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
  detail = redactSecrets(detail, secretsOf(credential)).slice(0, 300);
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

/** Credential headers for an API-key provider. */
export function authHeaders(credential: ApiKeyCredential): Record<string, string> {
  if (credential.protocol === "anthropic") {
    return { "x-api-key": credential.apiKey, "anthropic-version": "2023-06-01" };
  }
  return { Authorization: `Bearer ${credential.apiKey}` };
}

const str = (value: unknown) => (typeof value === "string" ? value : "");
const parse = (data: string): Json | null => {
  try {
    return JSON.parse(data) as Json;
  } catch {
    return null;
  }
};

/* ---- Model lists ---------------------------------------------------------- */

const nonChatModel = /(embed|tts|whisper|dall-e|moderation|transcribe|realtime|davinci|babbage|^image|gpt-image|sora|rerank)/i;
const isLevel = (value: unknown): value is ReasoningLevel => reasoningLevels.includes(value as ReasoningLevel);

/** Reads the model rows every OpenAI- or Anthropic-style list uses: `{data}`, `{models}` or a bare array. */
function modelRows(body: unknown): Json[] {
  if (Array.isArray(body)) return body as Json[];
  const value = (body ?? {}) as Json;
  const rows = value.data ?? value.models;
  return Array.isArray(rows) ? (rows as Json[]) : [];
}

function modelFromRow(row: Json): ModelInfo {
  const id = str(row.id) || str(row.slug) || str(row.model) || str(row.name);
  const label = str(row.display_name) || undefined;
  // Codex lists the levels each model accepts, as strings or { effort } objects.
  const levels = Array.isArray(row.supported_reasoning_levels)
    ? (row.supported_reasoning_levels as unknown[]).map((level) => (typeof level === "string" ? level : (level as Json)?.effort)).filter(isLevel)
    : [];
  return { id: id.replace(/^models\//, ""), label, ...(levels.length ? { efforts: levels } : {}) };
}

async function listFromEndpoint(url: string, headers: Record<string, string>, credential: Credential, fetcher: Fetcher) {
  const response = await fetcher(url, { headers, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw await failure(response, credential);
  const body = await response.json().catch(() => {
    throw new ProviderError("The endpoint's model list was not valid JSON. Check that the URL points at the API, not a web page.");
  });
  const rank = (row: Json) => (typeof row.priority === "number" ? row.priority : Infinity);
  const models = modelRows(body)
    // Codex marks models its own picker hides, and ranks the rest.
    .filter((row) => row.visibility === undefined || row.visibility === "list")
    .sort((a, b) => rank(a) - rank(b))
    .map(modelFromRow)
    .filter((model) => model.id && !nonChatModel.test(model.id));
  return [...new Map(models.map((model) => [model.id, model])).values()];
}

/* ---- Messages ------------------------------------------------------------- */

/** Keeps the newest images and replaces older ones with a short note, so long
 * conversations stay within request-size limits. */
export function pruneImages(messages: WireMessage[]): WireMessage[] {
  let remaining: number = limits.imagesSent;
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

const dataUrl = (part: { mediaType: string; data: string }) => `data:${part.mediaType};base64,${part.data}`;
const fallbackNote = "This model does not accept the selected reasoning setting, so the reply uses its default.";

/** The next lower level to try when a provider rejects the chosen one. */
function lowerLevel(level: ReasoningLevel): ReasoningLevel | null {
  return level === "max" || level === "xhigh" ? "high" : null;
}

/* ---- OpenAI Chat Completions ---------------------------------------------- */

const openAiChat: Adapter<ApiKeyCredential> = {
  request: (credential) => ({ url: endpoint(credential, "/chat/completions"), headers: authHeaders(credential) }),
  attempts(model, effort, system, messages) {
    const base = {
      model,
      stream: true,
      stream_options: { include_usage: true },
      messages: [
        { role: "system", content: system },
        ...messages.map((message) =>
          message.role === "assistant" || message.parts.every((part) => part.type === "text")
            ? { role: message.role, content: textOf(message) }
            : {
                role: "user",
                content: message.parts.map((part) =>
                  part.type === "text" ? { type: "text", text: part.text } : { type: "image_url", image_url: { url: dataUrl(part) } },
                ),
              },
        ),
      ],
    };
    if (effort === "auto") return [{ body: base }];
    const lower = lowerLevel(effort);
    return [
      { body: { ...base, reasoning_effort: effort } },
      ...(lower ? [{ body: { ...base, reasoning_effort: lower }, note: fallbackNote }] : []),
      { body: base, note: fallbackNote },
    ];
  },
  async *parse(body) {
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
    const rest = split(null);
    if (rest.reasoning) yield { type: "reasoning", kind: "raw", delta: rest.reasoning };
    if (rest.text) yield { type: "text", delta: rest.text };
    if (stopReason === "length") yield { type: "notice", message: "The reply reached the model's length limit." };
    if (stopReason === "content_filter") yield { type: "notice", message: "The provider's content filter stopped the reply." };
    yield { type: "done", stopReason };
  },
  async listModels(credential, fetcher) {
    const models = await listFromEndpoint(endpoint(credential, "/models"), authHeaders(credential), credential, fetcher);
    return models.sort((a, b) => a.id.localeCompare(b.id));
  },
};

/* ---- OpenAI Responses (API key and ChatGPT plan) --------------------------- */

function responsesAttempts(model: string, effort: Effort, system: string, messages: WireMessage[], extra: Json = {}): Attempt[] {
  const base = {
    model,
    instructions: system,
    stream: true,
    store: false,
    ...extra,
    input: messages.map((message) =>
      message.role === "assistant"
        ? { role: "assistant", content: [{ type: "output_text", text: textOf(message) }] }
        : {
            role: "user",
            content: message.parts.map((part) =>
              part.type === "text" ? { type: "input_text", text: part.text } : { type: "input_image", image_url: dataUrl(part) },
            ),
          },
    ),
  };
  const attempts: Attempt[] = [];
  if (effort !== "auto") {
    attempts.push({ body: { ...base, reasoning: { effort, summary: "auto" } } });
    const lower = lowerLevel(effort);
    if (lower) attempts.push({ body: { ...base, reasoning: { effort: lower, summary: "auto" } }, note: fallbackNote });
  }
  const note = effort === "auto" ? undefined : fallbackNote;
  attempts.push({ body: { ...base, reasoning: { summary: "auto" } }, note });
  attempts.push({ body: base, note });
  return attempts;
}

/**
 * Responses streams carry reasoning as deltas, but some backends (the ChatGPT
 * plan among them) only send it whole when a part or item finishes. Text that
 * already streamed is never repeated.
 */
export async function* parseResponses(body: ReadableStream<Uint8Array>): AsyncGenerator<ChatEvent> {
  const streamed = new Set<string>();
  let summaries = 0;
  let stopReason: string | undefined;
  const summary = function* (key: string, text: string): Generator<ChatEvent> {
    if (!text || streamed.has(key)) return;
    if (summaries++ > 0) yield { type: "reasoning", kind: "summary", delta: "\n\n" };
    streamed.add(key);
    yield { type: "reasoning", kind: "summary", delta: text };
  };
  for await (const message of readSse(body)) {
    if (message.data === "[DONE]") break;
    const event = parse(message.data);
    if (!event) continue;
    const type = str(event.type) || message.event || "";
    const item = str(event.item_id);
    switch (type) {
      case "response.output_text.delta":
        if (str(event.delta)) yield { type: "text", delta: str(event.delta) };
        break;
      case "response.reasoning_text.delta":
        if (str(event.delta)) {
          streamed.add(`raw:${item}`);
          yield { type: "reasoning", kind: "raw", delta: str(event.delta) };
        }
        break;
      case "response.reasoning_summary_text.delta": {
        const key = `summary:${item}:${String(event.summary_index ?? 0)}`;
        if (!str(event.delta)) break;
        if (!streamed.has(key)) {
          if (summaries++ > 0) yield { type: "reasoning", kind: "summary", delta: "\n\n" };
          streamed.add(key);
        }
        yield { type: "reasoning", kind: "summary", delta: str(event.delta) };
        break;
      }
      case "response.reasoning_summary_text.done":
        yield* summary(`summary:${item}:${String(event.summary_index ?? 0)}`, str(event.text));
        break;
      case "response.output_item.done": {
        const done = (event.item ?? {}) as Json;
        if (done.type !== "reasoning") break;
        const id = str(done.id);
        for (const [index, part] of ((done.summary as Json[] | undefined) ?? []).entries()) {
          yield* summary(`summary:${id}:${index}`, str(part.text));
        }
        if (!streamed.has(`raw:${id}`)) {
          const raw = ((done.content as Json[] | undefined) ?? []).map((part) => str(part.text)).join("");
          if (raw) yield { type: "reasoning", kind: "raw", delta: raw };
        }
        break;
      }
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

const openAiResponses: Adapter<ApiKeyCredential> = {
  request: (credential) => ({ url: endpoint(credential, "/responses"), headers: authHeaders(credential) }),
  attempts: (model, effort, system, messages) => responsesAttempts(model, effort, system, messages),
  parse: parseResponses,
  listModels: openAiChat.listModels,
};

const chatgpt: Adapter<ChatGptCredential> = {
  request: (credential) => ({ url: `${codexBaseUrl}/responses`, headers: codexHeaders(credential) }),
  attempts: (model, effort, system, messages) =>
    responsesAttempts(model, effort, system, messages, { include: ["reasoning.encrypted_content"] }),
  parse: parseResponses,
  async listModels(credential, fetcher) {
    try {
      const models = await listFromEndpoint(
        `${codexBaseUrl}/models?client_version=${codexClientVersion}`,
        codexHeaders(credential),
        credential,
        fetcher,
      );
      if (models.length) return models;
    } catch (error) {
      // A rejected sign-in is the learner's to fix; any other failure falls back to known models.
      if (error instanceof ProviderError && error.status === 401) throw error;
      // Say so in the server log: the fallback list is not what the account can use.
      console.warn(`Codex model list unavailable, using fallback list: ${error instanceof Error ? error.message : String(error)}`);
    }
    return fallbackCodexModels.map((id) => ({ id }));
  },
};

/* ---- Anthropic Messages ---------------------------------------------------- */

const anthropicEffort: Record<ReasoningLevel, string> = {
  none: "low",
  minimal: "low",
  low: "low",
  medium: "medium",
  high: "high",
  xhigh: "max",
  max: "max",
};
const thinkingBudget: Record<Effort, number> = {
  auto: 8000,
  none: 1024,
  minimal: 1024,
  low: 2048,
  medium: 8000,
  high: 16000,
  xhigh: 24000,
  max: 32000,
};

const anthropic: Adapter<ApiKeyCredential> = {
  request: (credential) => ({ url: endpoint(credential, "/messages"), headers: authHeaders(credential) }),
  attempts(model, effort, system, messages) {
    const base = {
      model,
      system,
      stream: true,
      messages: messages.map((message) => ({
        role: message.role,
        content: message.parts.map((part) =>
          part.type === "text"
            ? { type: "text", text: part.text }
            : { type: "image", source: { type: "base64", media_type: part.mediaType, data: part.data } },
        ),
      })),
    };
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
  },
  async *parse(body, model) {
    // Claude returns summarized thinking; other Anthropic-compatible hosts
    // generally stream the model's raw reasoning in thinking blocks.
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
  },
  async listModels(credential, fetcher) {
    // Anthropic lists newest first; keep that order.
    return listFromEndpoint(endpoint(credential, "/models?limit=1000"), authHeaders(credential), credential, fetcher);
  },
};

/* ---- Dispatch ------------------------------------------------------------- */

const adapters: { [P in Protocol]: Adapter<P extends "chatgpt" ? ChatGptCredential : ApiKeyCredential> } = {
  "openai-chat": openAiChat,
  "openai-responses": openAiResponses,
  anthropic,
  chatgpt,
};

function adapterFor(credential: Credential): Adapter<Credential> {
  const protocol: Protocol = credential.kind === "chatgpt" ? "chatgpt" : credential.protocol;
  return adapters[protocol] as Adapter<Credential>;
}

export const parseChatCompletions = (body: ReadableStream<Uint8Array>) => openAiChat.parse(body, "");
export const parseAnthropic = (body: ReadableStream<Uint8Array>, model: string) => anthropic.parse(body, model);

export function listModels(credential: Credential, fetcher: Fetcher = fetch): Promise<ModelInfo[]> {
  return adapterFor(credential).listModels(credential, fetcher);
}

export function buildAttempts(
  credential: Credential,
  model: string,
  effort: Effort,
  messages: WireMessage[],
  context?: StudyContext,
): Attempt[] {
  return adapterFor(credential).attempts(model, effort, buildSystemPrompt(context), pruneImages(messages));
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
  const adapter = adapterFor(credential);
  const attempts = buildAttempts(credential, model, effort, messages, context);
  const { url, headers } = adapter.request(credential);
  let firstRejection: ProviderError | null = null;
  for (const [index, attempt] of attempts.entries()) {
    const response = await fetcher(url, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify(attempt.body),
      signal,
    });
    if (response.ok && response.body) {
      if (attempt.note && index > 0) yield { type: "notice", message: attempt.note };
      const secrets = secretsOf(credential);
      for await (const event of adapter.parse(response.body, model)) {
        yield event.type === "error" ? { type: "error", message: redactSecrets(event.message, secrets) } : event;
      }
      return;
    }
    // Only request-shape errors are worth retrying with simpler reasoning
    // settings; the first rejection explains the problem best.
    const rejected = await failure(response, credential);
    if ((response.status === 400 || response.status === 422) && index < attempts.length - 1) {
      firstRejection ??= rejected;
      continue;
    }
    throw firstRejection ?? rejected;
  }
  throw new ProviderError("The provider returned an empty response.");
}
