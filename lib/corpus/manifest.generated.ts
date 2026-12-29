/* Generated from canonical JSON Schemas. Run bun run corpus:types. */

export interface CorpusManifest {
  schema_version: string;
  corpus_id: string;
  title: string;
  description?: string;
  books: {
    id: string;
    title: string;
    path: string;
    lesson_count: number;
    coverage: string;
  }[];
  schemas: {
    [k: string]: string;
  };
  generated_indexes: {
    [k: string]: string;
  };
  reports: {
    [k: string]: string;
  };
  created_at?: string;
  last_updated?: string;
}
