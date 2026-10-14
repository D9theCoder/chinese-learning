/* Generated from canonical JSON Schemas. Run npm run corpus:types. */

export interface LessonCorpus {
  schema_version: string;
  id: string;
  book_id: string;
  lesson_number: number;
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
  extraction: {
    status: "completed" | "in_progress" | "verified";
    method?: string;
    extracted_date?: string;
  };
  sections: Section[];
}
export interface Section {
  id: string;
  type:
    | "phonetics"
    | "vocabulary"
    | "text"
    | "grammar"
    | "exercise"
    | "character_writing"
    | "classroom_activity"
    | "summary"
    | "other";
  order: number;
  title?: {
    zh?: string;
    en?: string;
    pinyin?: string;
  };
  source: {
    source_id: string;
    pdf_page: number;
    printed_page?: number | null;
    bbox?: number[];
  };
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
