/** What a source search can be asked, shared by the search screen and the search API. */
export const SEARCH_KINDS = ["vocabulary", "grammar", "sentences"] as const;
export const searchScopes = [...SEARCH_KINDS, "all"] as const;
export const searchLanguages = ["hanzi", "pinyin", "english", "all"] as const;
export const searchMatches = ["contains", "whole"] as const;
export const defaultSearchLimit = 30;
export const maxSearchLimit = 50;

export type IndexKind = (typeof SEARCH_KINDS)[number];
export type SearchScope = (typeof searchScopes)[number];
export type SearchLanguage = (typeof searchLanguages)[number];
export type SearchMatch = (typeof searchMatches)[number];
