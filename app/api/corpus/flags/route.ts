import { NextResponse } from "next/server";
import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { apiError, privateHeaders } from "@/lib/corpus/api.server";
import { isStudyMarkId } from "@/lib/progress/ids";
import { resolveFlags } from "@/lib/progress/flagged.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const input = await request.text();
    if (input.length > 256_000) return NextResponse.json({ error: "Too many saved flags to resolve at once." }, { status: 400, headers: privateHeaders });
    let ids: unknown;
    try { ids = JSON.parse(input).ids; } catch { /* Invalid input is handled below. */ }
    if (!Array.isArray(ids) || ids.length > 5000 || !ids.every((id) => typeof id === "string" && isStudyMarkId(id))) {
      return NextResponse.json({ error: "Supply valid source or character flag IDs." }, { status: 400, headers: privateHeaders });
    }
    const repository = await getRepository();
    const data = await resolveFlags(repository, [...new Set<string>(ids)], await requestLanguage(request));
    return NextResponse.json(await repository.envelope(data, {}), { headers: privateHeaders });
  } catch (error) {
    const response = apiError(error);
    for (const [key, value] of Object.entries(privateHeaders)) response.headers.set(key, value);
    return response;
  }
}
