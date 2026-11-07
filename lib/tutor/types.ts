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

/** Reasoning levels providers name, lowest to highest. */
export const reasoningLevels = ["none", "minimal", "low", "medium", "high", "xhigh", "max"] as const;
export type ReasoningLevel = (typeof reasoningLevels)[number];
/** "auto" leaves the level to the model. */
export const efforts = ["auto", ...reasoningLevels] as const;
export type Effort = (typeof efforts)[number];
export const effortLabels: Record<Effort, string> = {
  auto: "Auto",
  none: "None",
  minimal: "Minimal",
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra high",
  max: "Max",
};

/** `efforts` lists the levels the provider says this model accepts, when it says. */
export type ModelInfo = { id: string; label?: string; efforts?: ReasoningLevel[] };

/** Levels offered when the provider does not list them for a model. */
const protocolEfforts: Record<Protocol, ReasoningLevel[]> = {
  "openai-chat": ["low", "medium", "high", "xhigh"],
  "openai-responses": ["low", "medium", "high", "xhigh"],
  chatgpt: ["low", "medium", "high", "xhigh"],
  anthropic: ["low", "medium", "high", "max"],
};

export function effortsFor(protocol: Protocol, model?: ModelInfo): Effort[] {
  return ["auto", ...(model?.efforts?.length ? model.efforts : protocolEfforts[protocol])];
}

export const dictationLanguages = ["zh", "en", "id"] as const;
export type DictationLanguage = (typeof dictationLanguages)[number];

/** Every tutor request carries this header; cross-site pages cannot send it without a CORS preflight. */
export const tutorClientHeader = { name: "x-tutor-client", value: "1" } as const;

/** Where ChatGPT-plan (Codex) requests go. Shown in Settings; used by the server. */
export const codexBaseUrl = "https://chatgpt.com/backend-api/codex";

/** One attached image, already downscaled in the browser. */
export type ImagePart = { type: "image"; mediaType: string; data: string };
export type TextPart = { type: "text"; text: string };
export type MessagePart = TextPart | ImagePart;
export type WireMessage = { role: "user" | "assistant"; parts: MessagePart[] };

/** A message's text parts as one string, paragraphs apart. */
export function textOf(message: { parts: MessagePart[] }): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n\n");
}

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
  /** Base64 characters per image; imagesSent of them plus text must fit body.chat. */
  imageChars: 600_000,
  imagesSent: 6,
  sealedChars: 16_000,
  audioChars: 14_000_000,
  /** Request bodies each route accepts, in bytes. */
  body: {
    credentials: 16_000,
    models: 32_000,
    poll: 4_000,
    chat: 4_200_000,
    transcribe: 14_100_000,
  },
} as const;
