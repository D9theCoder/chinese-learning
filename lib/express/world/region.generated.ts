/* Generated from the Express JSON Schemas. Run bun run corpus:types. */

export type Slug = string;
export type CanonicalId = string;
export type Step =
  | {
      id: Slug;
      kind: "word";
      origin: "source";
      wordId: CanonicalId;
    }
  | {
      id: Slug;
      kind: "note";
      origin: "authored";
      title: string;
      text: Text;
      castId?: Slug;
    }
  | {
      id: Slug;
      kind: "dialogue";
      origin: "authored";
      /**
       * @minItems 2
       * @maxItems 6
       */
      lines:
        | [
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            }
          ]
        | [
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            }
          ]
        | [
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            }
          ]
        | [
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            }
          ]
        | [
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            },
            {
              castId: Slug;
              hanzi: string;
              pinyin: string;
              english: string;
            }
          ];
    }
  | {
      id: Slug;
      kind: "grammar";
      origin: "authored";
      pointId: CanonicalId;
      title: string;
      text: Text;
    }
  | {
      id: Slug;
      kind: "funFact";
      origin: "authored";
      text: Text;
      castId?: Slug;
    }
  | {
      id: Slug;
      kind: "practice";
      origin: "authored";
      itemId: Slug;
    };
export type Text = string;
export type Item =
  | {
      id: Slug;
      origin: "authored";
      type: "listen-choose";
      levels: Levels;
      /**
       * Read aloud by the device voice; hidden until answered.
       */
      hanzi: string;
      /**
       * What the tiles show.
       */
      mode: "hanzi" | "pinyin";
      options: Choices;
      answer: string;
    }
  | {
      id: Slug;
      origin: "authored";
      type: "tone-listen";
      levels: Levels;
      /**
       * One character read aloud; the learner picks its tone.
       */
      hanzi: string;
      /**
       * 5 is the neutral tone.
       */
      answerTone: number;
    }
  | {
      id: Slug;
      origin: "authored";
      type: "meaning-choice";
      levels: Levels;
      wordId: CanonicalId;
      options: Choices;
      answer: string;
    }
  | {
      id: Slug;
      origin: "authored";
      type: "reverse-choice";
      levels: Levels;
      wordId: CanonicalId;
      options: Choices;
      answer: string;
    }
  | {
      id: Slug;
      origin: "authored";
      type: "match-pairs";
      levels: Levels;
      /**
       * Hanzi to meaning pairs. The whole set is worth one point.
       *
       * @minItems 4
       * @maxItems 5
       */
      wordIds:
        | [CanonicalId, CanonicalId, CanonicalId, CanonicalId]
        | [CanonicalId, CanonicalId, CanonicalId, CanonicalId, CanonicalId];
    }
  | {
      id: Slug;
      origin: "authored";
      type: "scramble";
      levels: Levels;
      english: string;
      /**
       * @minItems 2
       * @maxItems 8
       */
      tiles:
        | [string, string]
        | [string, string, string]
        | [string, string, string, string]
        | [string, string, string, string, string]
        | [string, string, string, string, string, string]
        | [string, string, string, string, string, string, string]
        | [string, string, string, string, string, string, string, string];
      /**
       * @minItems 2
       * @maxItems 8
       */
      answer:
        | [string, string]
        | [string, string, string]
        | [string, string, string, string]
        | [string, string, string, string, string]
        | [string, string, string, string, string, string]
        | [string, string, string, string, string, string, string]
        | [string, string, string, string, string, string, string, string];
    }
  | {
      id: Slug;
      origin: "authored";
      type: "fill-blank";
      levels: Levels;
      /**
       * Contains exactly one blank, written ＿.
       */
      sentence: string;
      english: string;
      options: Choices;
      answer: string;
    }
  | {
      id: Slug;
      origin: "authored";
      type: "pinyin-choice";
      levels: Levels;
      hanzi: string;
      /**
       * Pinyin with tone marks. Normal levels and shadow duels show multiple choice; boss fights ask for typed recall.
       */
      answer: string;
    }
  | {
      id: Slug;
      origin: "authored";
      type: "typed-pinyin";
      levels: Levels;
      hanzi: string;
      /**
       * Pinyin with tone marks. Tone numbers and spacing are accepted when scoring.
       */
      answer: string;
    }
  | {
      id: Slug;
      origin: "authored";
      type: "handwriting";
      levels: Levels;
      character: string;
    };
/**
 * The levels whose material this item tests; assessments draw by these.
 *
 * @minItems 1
 */
export type Levels = [number, ...number[]];
/**
 * @minItems 3
 * @maxItems 4
 */
export type Choices = [string, string, string] | [string, string, string, string];

/**
 * Authored Express Learn content for one region (one book lesson). Vocabulary is the book's, referenced by canonical id; everything else is app-written and marked origin=authored.
 */
export interface ExpressRegion {
  schemaVersion: 1;
  origin: "authored";
  id: Slug;
  planetId: Slug;
  lessonId: CanonicalId;
  title: string;
  /**
   * One line in Ge-chan's voice shown on the region intro.
   */
  hook: string;
  /**
   * @minItems 1
   */
  castIds: [Slug, ...Slug[]];
  /**
   * Han words outside the vocabulary scope that this region may use (particles, function words). Each one is reported by the validator.
   */
  allow?: string[];
  /**
   * @minItems 4
   * @maxItems 6
   */
  levels:
    [Level, Level, Level, Level] | [Level, Level, Level, Level, Level] | [Level, Level, Level, Level, Level, Level];
  /**
   * Every scored item. Levels, assessments and the boss draw from it.
   *
   * @minItems 1
   */
  pool: [Item, ...Item[]];
  story?: Story;
}
export interface Level {
  index: number;
  title: string;
  minutes: number;
  /**
   * @minItems 6
   * @maxItems 8
   */
  steps:
    | [Step, Step, Step, Step, Step, Step]
    | [Step, Step, Step, Step, Step, Step, Step]
    | [Step, Step, Step, Step, Step, Step, Step, Step];
}
/**
 * The region's story beats (spec section 8). `hook` stays the intro on entry; the others live here. English narrative: any Han text is scope-checked against the region's taught vocabulary like every other string. `arrival` is the planet's arrival scene and belongs only to the planet's first region.
 */
export interface Story {
  boss: {
    /**
     * The boss's name, in English.
     */
    name: string;
    /**
     * One line the boss says as the fight opens.
     */
    taunt: string;
  };
  /**
   * Ge-chan's line after the boss falls.
   */
  afterWin: string;
  /**
   * Ge-chan's line after the boss survives.
   */
  afterLoss: string;
  /**
   * @minItems 3
   * @maxItems 6
   */
  arrival?:
    | [
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        }
      ]
    | [
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        }
      ]
    | [
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        }
      ]
    | [
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        },
        {
          speaker: Slug;
          text: string;
        }
      ];
}
