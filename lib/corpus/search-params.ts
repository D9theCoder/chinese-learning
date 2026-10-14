import type { IndexKind } from "./repository";

export function parseSearchParams(params: URLSearchParams) {
  const kind = params.get("kind") ?? "vocabulary";
  const query = params.get("q") ?? "";
  const rawLesson = params.get("lesson");
  const rawLimit = params.get("limit") ?? "30";
  if (!["vocabulary", "grammar", "sentences"].includes(kind))
    throw new Error("Choose vocabulary, grammar, or sentences.");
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
    kind: kind as IndexKind,
    query,
    lessonNumber: rawLesson === null ? undefined : Number(rawLesson),
    limit: Number(rawLimit),
  };
}
