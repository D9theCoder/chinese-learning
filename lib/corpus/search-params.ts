import { SEARCH_KINDS } from "./repository";
import type { SearchLanguage, SearchScope } from "./repository";

const SCOPES: readonly string[] = [...SEARCH_KINDS, "all"];
const LANGUAGES: readonly string[] = ["hanzi", "pinyin", "english", "all"];
const MATCHES: readonly string[] = ["contains", "whole"];

export function parseSearchParams(params: URLSearchParams) {
  const kind = params.get("kind") ?? "vocabulary";
  const language = params.get("language") ?? "all";
  const match = params.get("match") ?? "contains";
  const query = params.get("q") ?? "";
  const rawLesson = params.get("lesson");
  const rawLimit = params.get("limit") ?? "30";
  if (!SCOPES.includes(kind))
    throw new Error("Choose vocabulary, grammar, sentences, or all.");
  if (!LANGUAGES.includes(language))
    throw new Error("Choose Hanzi, pinyin, English, or all.");
  if (!MATCHES.includes(match))
    throw new Error("Choose contains or whole word.");
  if (query.length > 100)
    throw new Error("Keep the search query under 100 characters.");
  if (rawLesson !== null && !/^[1-9]\d?$/.test(rawLesson))
    throw new Error("Invalid lesson filter.");
  if (
    !/^\d{1,2}$/.test(rawLimit) ||
    Number(rawLimit) < 1 ||
    Number(rawLimit) > 50
  )
    throw new Error("Use a result limit from 1 to 50.");
  return {
    kind: kind as SearchScope,
    language: language as SearchLanguage,
    wholeWord: match === "whole",
    query,
    lessonNumber: rawLesson === null ? undefined : Number(rawLesson),
    limit: Number(rawLimit),
  };
}
