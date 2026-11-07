import { readSse } from "./sse";
import { tutorClientHeader, type ChatEvent, type ChatRequest, type DictationLanguage, type KeyProtocol, type ModelInfo } from "./types";

/** Browser calls to the tutor API. The header marks requests from this app;
 * the server rejects requests without it. */
const headers = { "Content-Type": "application/json", [tutorClientHeader.name]: tutorClientHeader.value };

export class TutorRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "TutorRequestError";
  }
}

async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { method: "POST", headers, body: JSON.stringify(body), signal, credentials: "same-origin" });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new TutorRequestError("The app server could not be reached. Check your connection.", 0);
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new TutorRequestError(data.error ?? `The request failed (status ${response.status}).`, response.status);
  return data;
}

export function sealApiKey(protocol: KeyProtocol, baseUrl: string, apiKey: string) {
  return post<{ credential: string; baseUrl: string; fingerprint: string }>("/api/tutor/credentials", { protocol, baseUrl, apiKey });
}

export function fetchModels(credential: string) {
  return post<{ models: ModelInfo[]; credential?: string }>("/api/tutor/models", { credential });
}

export function startChatGptLogin() {
  return post<{ deviceAuthId: string; userCode: string; verificationUrl: string; interval: number }>("/api/tutor/chatgpt/start", {});
}

export function pollChatGptLogin(deviceAuthId: string, userCode: string, signal?: AbortSignal) {
  return post<{ status: "pending" } | { status: "complete"; credential: string; email?: string; fingerprint: string }>(
    "/api/tutor/chatgpt/poll",
    { deviceAuthId, userCode },
    signal,
  );
}

export function transcribe(credential: string, audio: string, mediaType: string, language: DictationLanguage) {
  return post<{ text: string }>("/api/tutor/transcribe", { credential, audio, mediaType, language });
}

export async function* streamTutor(request: ChatRequest, signal: AbortSignal): AsyncGenerator<ChatEvent> {
  let response: Response;
  try {
    response = await fetch("/api/tutor/chat", {
      method: "POST",
      headers,
      body: JSON.stringify(request),
      signal,
      credentials: "same-origin",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    yield { type: "error", message: "The app server could not be reached. Check your connection." };
    return;
  }
  if (!response.ok || !response.body) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    yield { type: "error", message: data.error ?? `The tutor request failed (status ${response.status}).` };
    return;
  }
  try {
    for await (const message of readSse(response.body)) {
      try {
        yield JSON.parse(message.data) as ChatEvent;
      } catch {
        // Ignore malformed frames.
      }
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    if (signal.aborted) return;
    yield { type: "error", message: "The reply stream was interrupted. Retry the message." };
  }
}
