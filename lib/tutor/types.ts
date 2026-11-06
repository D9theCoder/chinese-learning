/** Shared between the browser and the tutor API routes. No secrets live here:
 * credentials cross the wire only as sealed (server-encrypted) strings. */

export const protocols = ["openai-chat", "openai-responses", "anthropic", "chatgpt"] as const;
export type Protocol = (typeof protocols)[number];
/** Protocols configured with an endpoint and API key; ChatGPT uses sign-in. */
export type KeyProtocol = Exclude<Protocol, "chatgpt">;

export const protocolLabels: Record<Protocol, string> = {
  "openai-chat": "OpenAI Chat Completions",
  "openai-responses": "OpenAI Responses",
  anthropic: "Anthropic Messages",
  chatgpt: "ChatGPT sign-in (Codex)",
};

export const defaultEndpoints: Record<KeyProtocol, string> = {
  "openai-chat": "https://api.openai.com/v1",
  "openai-responses": "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com",
};

export const efforts = ["auto", "minimal", "low", "medium", "high", "max"] as const;
export type Effort = (typeof efforts)[number];
export const effortLabels: Record<Effort, string> = {
  auto: "Auto",
  minimal: "Minimal",
  low: "Low",
  medium: "Medium",
  high: "High",
  max: "Max",
};

export type ModelInfo = { id: string; label?: string };

/** One attached image, already downscaled in the browser. */
export type ImagePart = { type: "image"; mediaType: string; data: string };
export type TextPart = { type: "text"; text: string };
export type MessagePart = TextPart | ImagePart;
export type WireMessage = { role: "user" | "assistant"; parts: MessagePart[] };

export type StudyContext = {
  path?: string;
  title?: string;
  selection?: string;
};

export type ChatRequest = {
  credential: string;
  model: string;
  effort: Effort;
  messages: WireMessage[];
  context?: StudyContext;
};

/** Normalized stream events the chat route sends as server-sent events.
 * `reasoning.kind` is "raw" for chain-of-thought text the provider exposes
 * and "summary" for provider-written reasoning summaries. */
export type ChatEvent =
  | { type: "text"; delta: string }
  | { type: "reasoning"; kind: "raw" | "summary"; delta: string }
  | { type: "notice"; message: string }
  | { type: "credential"; credential: string }
  | { type: "usage"; inputTokens?: number; outputTokens?: number; reasoningTokens?: number }
  | { type: "error"; message: string }
  | { type: "done"; stopReason?: string };

export const limits = {
  messages: 80,
  textChars: 24_000,
  imagesPerMessage: 4,
  imageBytes: 1_600_000,
  imagesSent: 6,
} as const;
