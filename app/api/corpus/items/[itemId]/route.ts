import { requestLanguage } from "@/lib/i18n/server";
import { getLibrary } from "@/lib/corpus/repository.server";
import { corpusJson, corpusRoute } from "@/lib/corpus/api.server";
import { itemIdPattern } from "@/lib/corpus/ids";

export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  context: { params: Promise<{ itemId: string }> },
) {
  const { itemId } = await context.params;
  if (!itemIdPattern.test(itemId))
    return corpusJson({ error: "Invalid canonical item ID." }, 400);
  return corpusRoute(async () => {
    const library = await getLibrary();
    const item = await library.getItem(itemId, await requestLanguage(request));
    if (!item)
      return corpusJson({ error: "Source item not found." }, 404);
    return corpusJson(await library.envelope(item, {}));
  });
}
