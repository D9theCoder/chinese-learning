/* Generated from the Express JSON Schemas. Run bun run corpus:types. */

/**
 * Planet configuration for Express Learn. One planet per HSK level; its regions derive from the mounted books.
 */
export interface ExpressPlanets {
  /**
   * @minItems 1
   */
  planets: [
    {
      id: string;
      hskLevel: number;
      title: string;
      status: "published" | "preview" | "locked";
      bookIds: string[];
      artId: string;
      /**
       * Optional: a word list defining which words count as this HSK level. Unused while the book's own words are kept as taught.
       */
      wordListPath?: string;
    },
    ...{
      id: string;
      hskLevel: number;
      title: string;
      status: "published" | "preview" | "locked";
      bookIds: string[];
      artId: string;
      /**
       * Optional: a word list defining which words count as this HSK level. Unused while the book's own words are kept as taught.
       */
      wordListPath?: string;
    }[]
  ];
}
