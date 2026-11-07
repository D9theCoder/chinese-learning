/** Corpus API addresses used by browser code, so no component spells out a path. */
export const corpusUrl = {
  item: (id: string) => `/api/corpus/items/${encodeURIComponent(id)}`,
  characters: "/api/corpus/characters",
  flags: "/api/corpus/flags",
  search: (query: URLSearchParams) => `/api/corpus/search?${query}`,
};
