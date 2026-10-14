/* Generated from canonical JSON Schemas. Run npm run corpus:types. */

export interface BookMetadata {
  schema_version: string;
  id: string;
  title: {
    zh: string;
    en: string;
    pinyin?: string;
  };
  edition: string;
  course_name: string;
  source_pdf: {
    filename: string;
    physical_page_count: number;
    sha256: string;
    has_embedded_text_layer?: boolean;
  };
  physical_page_count: number;
  languages: string[];
  printed_page_mapping: {
    formula: string;
    first_printed_page_pdf: number;
    last_printed_page_pdf: number;
    front_matter_pages?: number[];
  };
  coverage_status: {
    total_planned_lessons_in_toc: number;
    present_lessons_count: number;
    present_lesson_ids: string[];
    notes: string;
  };
  lessons: {
    lesson_number: number;
    id: string;
    file: string;
    title: {
      zh: string;
      en: string;
    };
    pdf_page_start: number;
    pdf_page_end: number;
    printed_page_start: number;
    printed_page_end: number;
  }[];
  appendices: {
    id: string;
    file: string;
    title: string;
    pdf_page_start: number;
    pdf_page_end: number;
    printed_page_start: number;
    printed_page_end: number;
    completeness: "complete" | "partial";
  }[];
  copyright_licensing: {
    status: string;
    notice: string;
    commercial_use_permitted: boolean;
    distribution_policy?: string;
  };
}
