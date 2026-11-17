import { getExpressSource } from "@/lib/express/catalog.server";
import { createExpressService, ExpressRequestError, parseBrowse } from "@/lib/express/projection.server";
import { parseExpressResource } from "@/lib/express/routes";
import { requestLanguage } from "@/lib/i18n/server";
import { apiError, corpusJson } from "@/lib/corpus/api.server";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  try {
    const service = await createExpressService(await getExpressSource(), await requestLanguage(request));
    const path = (await params).path ?? [];
    const options = parseBrowse(new URL(request.url).searchParams);
    const resource = parseExpressResource(path);
    if (!resource) throw new ExpressRequestError("This Express resource is unavailable.", 404);
    let data: unknown;
    switch (resource.kind) {
      case "overview": data = await service.overview(); break;
      case "lessons": data = await service.lessons(options.book); break;
      case "lessonDetail": data = await service.lessonDetail(resource.lessonNumber, options.book); break;
      case "words": data = await service.words(options); break;
      case "worldWords": data = await service.worldWords(); break;
      case "grammar": data = await service.grammar(options); break;
      case "grammarIndex": data = await service.grammarIndex(options.book); break;
      case "worldGrammar": data = await service.worldGrammar(options.book); break;
      case "grammarDetail": data = await service.grammarDetail(options.book ?? "", resource.category, resource.id); break;
      case "planets": data = await service.planetsMap(); break;
      case "region": data = await service.region(resource.planetId, resource.order); break;
    }
    const browse = data as { available?: number; entries?: unknown[]; next_cursor?: string | null };
    return corpusJson(service.envelope(data, {
      ...("available" in browse ? { available: browse.available, returned: browse.entries?.length, next_cursor: browse.next_cursor } : {}),
    }));
  } catch (error) {
    if (error instanceof ExpressRequestError)
      return corpusJson({ error: error.message }, error.status);
    return apiError(error);
  }
}
