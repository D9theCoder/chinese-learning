import { NextResponse } from "next/server";
import { endpoint, ProviderError } from "@/lib/tutor/providers.server";
import { errorResponse, readJson, rejectForeign, transcribeSchema, tutorHeaders } from "@/lib/tutor/request.server";
import { unseal } from "@/lib/tutor/vault.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Voice input for browsers without speech recognition: transcribes a short
 * recording through an OpenAI-compatible provider's transcription endpoint. */
export async function POST(request: Request) {
  const rejected = rejectForeign(request);
  if (rejected) return rejected;
  try {
    const input = await readJson(request, transcribeSchema, 14_100_000);
    const credential = await unseal(input.credential);
    if (credential.kind !== "api-key" || credential.protocol === "anthropic") {
      throw new ProviderError("Voice transcription needs an OpenAI-compatible provider. Choose one in the tutor, or use a browser with speech recognition.", 400);
    }
    const audio = Buffer.from(input.audio, "base64");
    const type = input.mediaType.split(";")[0];
    const extension = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : type.includes("wav") ? "wav" : "webm";
    let lastError: ProviderError | null = null;
    for (const model of ["gpt-4o-mini-transcribe", "whisper-1"]) {
      const form = new FormData();
      form.append("file", new Blob([audio], { type }), `speech.${extension}`);
      form.append("model", model);
      form.append("language", input.language);
      const response = await fetch(endpoint(credential, "/audio/transcriptions"), {
        method: "POST",
        headers: { Authorization: `Bearer ${credential.apiKey}` },
        body: form,
        signal: AbortSignal.timeout(60_000),
      });
      if (response.ok) {
        const body = (await response.json()) as { text?: string };
        return NextResponse.json({ text: body.text ?? "" }, { headers: tutorHeaders });
      }
      lastError = new ProviderError(`The provider could not transcribe the recording (status ${response.status}).`);
      if (response.status !== 400 && response.status !== 404) break;
    }
    throw lastError ?? new ProviderError("The provider could not transcribe the recording.");
  } catch (error) {
    return errorResponse(error);
  }
}
