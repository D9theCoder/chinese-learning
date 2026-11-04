import "server-only";
import { cookies } from "next/headers";
import { isLanguage, languageStorageKey, type Language } from "./index";

/** The learner's language for this request: an explicit `lang` query value
 * (used so cached responses are keyed by language), else the language cookie
 * the app mirrors from the stored preference. Anything else is English. */
export async function requestLanguage(request?: Request): Promise<Language> {
  const explicit = request ? new URL(request.url).searchParams.get("lang") : null;
  if (isLanguage(explicit)) return explicit;
  const stored = (await cookies()).get(languageStorageKey)?.value;
  return isLanguage(stored) ? stored : "en";
}
