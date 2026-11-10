import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { corpusJson, corpusRoute } from "@/lib/corpus/api.server";
import { isStudyMarkId } from "@/lib/progress/ids";
import { resolveFlags } from "@/lib/progress/flagged.server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return corpusRoute(async () => {
    const input = await request.text();
    if (input.length > 256_000) return corpusJson({ error: "Too many saved flags to resolve at once." }, 400);
    let ids: unknown;
    try { ids = JSON.parse(input).ids; } catch { /* Invalid input is handled below. */ }
    if (!Array.isArray(ids) || ids.length > 5000 || !ids.every((id) => typeof id === "string" && isStudyMarkId(id))) {
      return corpusJson({ error: "Supply valid source or character flag IDs." }, 400);
    }
    const repository = await getRepository();
    const data = await resolveFlags(repository, [...new Set<string>(ids)], await requestLanguage(request));
    return corpusJson(await repository.envelope(data, {}));
  });
}
