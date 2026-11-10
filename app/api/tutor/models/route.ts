import { NextResponse } from "next/server";
import { listModels } from "@/lib/tutor/providers.server";
import { credentialSchema, errorResponse, openCredential, readJson, rejectForeign, tutorHeaders } from "@/lib/tutor/request.server";
import { limits } from "@/lib/tutor/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rejected = rejectForeign(request);
  if (rejected) return rejected;
  try {
    const input = await readJson(request, credentialSchema, limits.body.models);
    const { credential, refreshed } = await openCredential(input.credential);
    const models = await listModels(credential);
    return NextResponse.json({ models, credential: refreshed }, { headers: tutorHeaders });
  } catch (error) {
    return errorResponse(error);
  }
}
