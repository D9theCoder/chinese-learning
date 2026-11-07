import { NextResponse } from "next/server";
import { normalizeBaseUrl } from "@/lib/tutor/providers.server";
import { errorResponse, readJson, rejectForeign, sealSchema, tutorHeaders } from "@/lib/tutor/request.server";
import { fingerprint, seal } from "@/lib/tutor/vault.server";
import { limits } from "@/lib/tutor/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Seals an API key with the endpoint it belongs to. The response holds only
 * the sealed string and a short fingerprint, never the key. */
export async function POST(request: Request) {
  const rejected = rejectForeign(request);
  if (rejected) return rejected;
  try {
    const input = await readJson(request, sealSchema, limits.body.credentials);
    const baseUrl = normalizeBaseUrl(input.baseUrl);
    const apiKey = input.apiKey.trim();
    const credential = await seal({ kind: "api-key", protocol: input.protocol, baseUrl, apiKey });
    return NextResponse.json({ credential, baseUrl, fingerprint: fingerprint(apiKey) }, { headers: tutorHeaders });
  } catch (error) {
    return errorResponse(error);
  }
}
