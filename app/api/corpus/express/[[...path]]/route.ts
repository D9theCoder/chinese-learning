import { NextResponse } from "next/server";
import { getExpressSource } from "@/lib/express/catalog.server";
import { createExpressService, ExpressRequestError, parseBrowse } from "@/lib/express/projection.server";
import { requestLanguage } from "@/lib/i18n/server";
import { apiError, privateHeaders } from "@/lib/corpus/api.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  try {
    const service = await createExpressService(await getExpressSource(), await requestLanguage(request));
    const path = (await params).path ?? [];
    const options = parseBrowse(new URL(request.url).searchParams);
    let data: unknown;
    if (!path.length) data = await service.overview();
    else if (path.length === 1 && path[0] === "words") data = await service.words(options);
    else if (path[0] === "grammar" && path.length === 1) data = await service.grammar(options);
    else if (path[0] === "grammar" && path.length === 3) data = await service.grammarDetail(options.book ?? "", path[1], path[2]);
    else if (path[0] === "topics" && path.length === 2) data = service.courseTopics(path[1]);
    else if (path[0] === "topics" && path.length === 3) data = await service.topicEntries(path[1], path[2], options);
    else throw new ExpressRequestError("This Express resource is unavailable.", 404);
    const browse = data as { available?: number; entries?: unknown[]; next_cursor?: string | null };
    return NextResponse.json(service.envelope(data, {
      ...("available" in browse ? { available: browse.available, returned: browse.entries?.length, next_cursor: browse.next_cursor } : {}),
    }), { headers: privateHeaders });
  } catch (error) {
    if (error instanceof ExpressRequestError)
      return NextResponse.json({ error: error.message }, { status: error.status, headers: privateHeaders });
    const response = apiError(error);
    for (const [key, value] of Object.entries(privateHeaders)) response.headers.set(key, value);
    return response;
  }
}
