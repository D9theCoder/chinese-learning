import {
  defaultSearchLimit,
  maxSearchLimit,
  searchLanguages,
  searchMatches,
  searchScopes,
  type SearchLanguage,
  type SearchScope,
} from "./search-options";
import { parseLessonNumber } from "@/lib/corpus/ids";


export function parseSearchParams(params: URLSearchParams) {
  const kind = params.get("kind") ?? "vocabulary";
  const language = params.get("language") ?? "all";
  const match = params.get("match") ?? "contains";
  const query = params.get("q") ?? "";
  const rawLesson = params.get("lesson");
  const rawLimit = params.get("limit") ?? String(defaultSearchLimit);
  if (!(searchScopes as readonly string[]).includes(kind))
    throw new Error("Choose vocabulary, grammar, sentences, or all.");
  if (!(searchLanguages as readonly string[]).includes(language))
    throw new Error("Choose Hanzi, pinyin, English, or all.");
  if (!(searchMatches as readonly string[]).includes(match))
    throw new Error("Choose contains or whole word.");
  if (query.length > 100)
    throw new Error("Keep the search query under 100 characters.");
  if (rawLesson !== null && parseLessonNumber(rawLesson) === null)
    throw new Error("Invalid lesson filter.");
  if (
    !/^\d{1,2}$/.test(rawLimit) ||
    Number(rawLimit) < 1 ||
    Number(rawLimit) > maxSearchLimit
  )
    throw new Error(`Use a result limit from 1 to ${maxSearchLimit}.`);
  return {
    kind: kind as SearchScope,
    language: language as SearchLanguage,
    wholeWord: match === "whole",
    query,
    lessonNumber: rawLesson === null ? undefined : Number(rawLesson),
    limit: Number(rawLimit),
  };
}
