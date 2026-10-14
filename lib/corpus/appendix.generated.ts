/* Generated from canonical JSON Schemas. Run npm run corpus:types. */

export interface AppendixRecord {
  schema_version: string;
  id: string;
  book_id: string;
  appendix_type: string;
  title: {
    zh: string;
    en?: string;
    pinyin?: string;
  };
  source: {
    source_id: string;
    pdf_page_start: number;
    pdf_page_end: number;
    printed_page_start: number;
    printed_page_end: number;
  };
  completeness: "complete" | "partial";
  verification: {
    status:
      "unreviewed" | "machine_checked" | "needs_review" | "human_verified";
    source_origin: "textbook" | "editorial" | "generated";
    issues?: string[];
  };
  content: {
    [k: string]: unknown;
  };
}
