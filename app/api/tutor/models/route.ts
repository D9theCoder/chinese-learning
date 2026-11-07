import { NextResponse } from "next/server";
import { ensureFresh } from "@/lib/tutor/chatgpt-auth.server";
import { listModels } from "@/lib/tutor/providers.server";
import { credentialSchema, errorResponse, readJson, rejectForeign, tutorHeaders } from "@/lib/tutor/request.server";
import { seal, unseal } from "@/lib/tutor/vault.server";
import { limits } from "@/lib/tutor/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rejected = rejectForeign(request);
  if (rejected) return rejected;
  try {
    const input = await readJson(request, credentialSchema, limits.body.models);
    let credential = await unseal(input.credential);
    let refreshed: string | undefined;
    if (credential.kind === "chatgpt") {
      const fresh = await ensureFresh(credential);
      credential = fresh.credential;
      if (fresh.refreshed) refreshed = await seal(credential);
    }
    const models = await listModels(credential);
    return NextResponse.json({ models, credential: refreshed }, { headers: tutorHeaders });
  } catch (error) {
    return errorResponse(error);
  }
}
