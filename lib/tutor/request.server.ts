import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { privateHeaders } from "@/lib/http/private-headers";
import { ChatGptAuthError, ensureFresh } from "./chatgpt-auth.server";
import { ProviderError } from "./providers.server";
import { seal, unseal, type Credential, VaultError } from "./vault.server";
import { efforts, limits, protocols, tutorClientHeader } from "./types";

/** Tutor responses share the corpus route's private cache policy. */
export const tutorHeaders = privateHeaders;

/** Unseals a stored credential and refreshes an expired ChatGPT session,
 * re-sealing it whenever the tokens changed. */
export async function openCredential(sealedCredential: string): Promise<{
  credential: Credential;
  refreshed?: string;
}> {
  let credential = await unseal(sealedCredential);
  let refreshed: string | undefined;
  if (credential.kind === "chatgpt") {
    const fresh = await ensureFresh(credential);
    credential = fresh.credential;
    if (fresh.refreshed) refreshed = await seal(credential);
  }
  return { credential, refreshed };
}

/** Accepts only same-origin requests from the app's own client code. The
 * custom header forces a CORS preflight that other origins cannot pass. */
export function rejectForeign(request: Request): NextResponse | null {
  const fetchSite = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const sameOrigin =
    fetchSite !== null
      ? fetchSite === "same-origin"
      : origin !== null && host !== null && (() => {
          try {
            return new URL(origin).host === host;
          } catch {
            return false;
          }
        })();
  if (!sameOrigin || request.headers.get(tutorClientHeader.name) !== tutorClientHeader.value) {
    return NextResponse.json({ error: "Tutor requests must come from this app." }, { status: 403, headers: tutorHeaders });
  }
  return null;
}

export async function readJson<T>(request: Request, schema: z.ZodType<T>, maxBytes: number): Promise<T> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > maxBytes) throw new ProviderError("The request is too large. Remove an image or start a new chat.", 413);
  const text = await request.text();
  if (text.length > maxBytes) throw new ProviderError("The request is too large. Remove an image or start a new chat.", 413);
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new ProviderError("The request was not valid JSON.", 400);
  }
  const result = schema.safeParse(value);
  if (!result.success) throw new ProviderError("The request was not in the expected format.", 400);
  return result.data;
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof ProviderError || error instanceof ChatGptAuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status, headers: tutorHeaders });
  }
  if (error instanceof VaultError) {
    return NextResponse.json({ error: error.message }, { status: 400, headers: tutorHeaders });
  }
  // Never echo unknown errors: they could carry request details.
  console.error("Tutor request failed", error instanceof Error ? error.name : "UnknownError");
  return NextResponse.json(
    { error: error instanceof Error && error.name === "TimeoutError" ? "The provider did not respond in time." : "The tutor request failed. Retry in a moment." },
    { status: 502, headers: tutorHeaders },
  );
}

const sealed = z.string().min(8).max(limits.sealedChars);
const base64 = z.string().regex(/^[A-Za-z0-9+/]+=*$/);

export const sealSchema = z.object({
  protocol: z.enum(protocols).exclude(["chatgpt"]),
  baseUrl: z.string().min(1).max(500),
  apiKey: z.string().min(1).max(4000),
});

export const credentialSchema = z.object({ credential: sealed });

const part = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string().max(limits.textChars) }),
  z.object({
    type: z.literal("image"),
    mediaType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
    data: base64.max(limits.imageChars),
  }),
]);

export const chatSchema = z.object({
  credential: sealed,
  model: z.string().min(1).max(200),
  effort: z.enum(efforts),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        // The client merges consecutive turns from one role, so a turn may hold several messages' parts.
        parts: z.array(part).min(1).max(64),
      }),
    )
    .min(1)
    .max(limits.messages)
    .refine((messages) => messages.at(-1)?.role === "user", "The last message must be from the learner."),
  context: z
    .object({
      path: z.string().max(300).optional(),
      title: z.string().max(300).optional(),
      selection: z.string().max(4000).optional(),
    })
    .optional(),
});

export const pollSchema = z.object({
  deviceAuthId: z.string().min(1).max(500),
  userCode: z.string().min(1).max(50),
});

export const transcribeSchema = z.object({
  credential: sealed,
  audio: base64.max(limits.audioChars),
  mediaType: z.string().regex(/^audio\/[\w.+-]+(;.*)?$/).max(100),
});
