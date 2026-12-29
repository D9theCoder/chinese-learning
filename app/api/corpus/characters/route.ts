import { requestLanguage } from "@/lib/i18n/server";
import { getLibrary } from "@/lib/corpus/repository.server";
import { corpusJson, corpusRoute } from "@/lib/corpus/api.server";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return corpusRoute(async () => {
    const library = await getLibrary();
    const characters = await library.listCharacters(await requestLanguage(request));
    return corpusJson(
      await library.envelope(characters, {
        scope: "vocabulary",
        returned: characters.length,
      }),
    );
  });
}
