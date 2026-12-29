import { requestLanguage } from "@/lib/i18n/server";
import { getLibrary } from "@/lib/corpus/repository.server";
import { corpusJson, corpusRoute } from "@/lib/corpus/api.server";

export const dynamic = "force-dynamic";
/** Everything the browser needs to search on its own (`lib/corpus/search-index.ts`). */
export async function GET(request: Request) {
  return corpusRoute(async () => {
    const library = await getLibrary();
    return corpusJson(await library.envelope(await library.searchDocuments(await requestLanguage(request)), {}));
  });
}
