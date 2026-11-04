import { NextResponse } from "next/server";
import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { apiError, privateHeaders } from "@/lib/corpus/api.server";
import { parseSearchParams } from "@/lib/corpus/search-params";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  let params;
  try {
    params = parseSearchParams(new URL(request.url).searchParams);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid search." },
      { status: 400 },
    );
  }
  try {
    const repository = await getRepository();
    const results = await repository.search(
      params.kind,
      params.query,
      params.lessonNumber,
      params.limit,
      params.language,
      params.wholeWord,
      await requestLanguage(request),
    );
    return NextResponse.json(
      await repository.envelope(results, {
        kind: params.kind,
        returned: results.length,
        language: params.language,
        match: params.wholeWord ? "whole" : "contains",
        limit: params.limit,
      }),
      { headers: privateHeaders },
    );
  } catch (error) {
    return apiError(error);
  }
}
