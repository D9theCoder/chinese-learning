import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { corpusJson, corpusRoute } from "@/lib/corpus/api.server";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return corpusRoute(async () => {
    const repository = await getRepository();
    const characters = await repository.listCharacters(await requestLanguage(request));
    return corpusJson(
      await repository.envelope(characters, {
        scope: "vocabulary",
        returned: characters.length,
      }),
    );
  });
}
