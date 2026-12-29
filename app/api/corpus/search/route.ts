import { requestLanguage } from "@/lib/i18n/server";
import { getLibrary } from "@/lib/corpus/repository.server";
import { corpusJson, corpusRoute } from "@/lib/corpus/api.server";
import { parseSearchParams } from "@/lib/corpus/search-params";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  let params;
  try {
    params = parseSearchParams(new URL(request.url).searchParams);
  } catch (error) {
    return corpusJson(
      { error: error instanceof Error ? error.message : "Invalid search." },
      400,
    );
  }
  return corpusRoute(async () => {
    const library = await getLibrary();
    const results = await library.search({
      scope: params.kind,
      query: params.query,
      lessonId: params.lessonId,
      limit: params.limit,
      language: params.language,
      wholeWord: params.wholeWord,
      locale: await requestLanguage(request),
    });
    return corpusJson(
      await library.envelope(results, {
        kind: params.kind,
        returned: results.length,
        language: params.language,
        match: params.wholeWord ? "whole" : "contains",
        limit: params.limit,
      }),
    );
  });
}
