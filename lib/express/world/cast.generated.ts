/* Generated from the Express JSON Schemas. Run bun run corpus:types. */

/**
 * The app-written cast of Express Learn. Ge-chan is the protagonist. Authored for Express only; the Lessons reader keeps the book's characters.
 */
export interface ExpressCast {
  origin: "authored";
  /**
   * @minItems 1
   */
  cast: [
    {
      id: string;
      /**
       * Name in Latin letters, as written in English text.
       */
      name: string;
      hanzi: string;
      pinyin: string;
      bio: string;
      protagonist?: true;
    },
    ...{
      id: string;
      /**
       * Name in Latin letters, as written in English text.
       */
      name: string;
      hanzi: string;
      pinyin: string;
      bio: string;
      protagonist?: true;
    }[]
  ];
}
