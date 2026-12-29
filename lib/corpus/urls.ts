/** Corpus API addresses used by browser code, so no component spells out a path. */
export const corpusUrl = {
  item: (id: string) => `/api/corpus/items/${encodeURIComponent(id)}`,
  audio: (sectionId: string) => `/api/corpus/audio/${encodeURIComponent(sectionId)}`,
  characters: "/api/corpus/characters",
  flags: "/api/corpus/flags",
  searchIndex: "/api/corpus/search/index",
  search: (query: URLSearchParams) => `/api/corpus/search?${query}`,
};
