# Study Aids Curation (`lib/express/curation/study-aids/`)

App-authored learning notes for Express Learn (W4), stored outside the canonical textbook corpus (`books/`) and outside the catalog hash inputs (`lib/express/curation/*.json`).

## Files

- `tone-notes.json`: Explanations for rule-driven tone changes detected from printed pinyin (`third-tone-sandhi`, `bu-tone-sandhi`, `yi-tone-sandhi`, `neutral-tone`). Spoken sandhi is explained without ever rewriting printed pinyin.
- `study-tips.json`: Usage contrasts, measure-word hints, and character-component/radical notes keyed to canonical item IDs, grammar IDs, or exact Hanzi strings.
- `fun-facts.json`: Short Chinese language and copybook culture notes selected deterministically by calendar date (`YYYY-MM-DD`) so the day's fact stays stable offline.

## Entry Fields

Every entry in every file includes:

- `id` (`string`): Stable unique identifier.
- `status` (`"draft" | "reviewed"`): Only `"reviewed"` entries ship in the UI. `"draft"` entries are ignored by `lib/express/study-aids.ts`.
- `title` (`string`): Concise English heading shown inside the `Bubble` popover.
- `body` (`string`): Clear, concise explanation for beginners. Printed pinyin stays exactly as printed in the source.
- `source` (`string`, optional) / `rationale` (`string`, optional): Every `"reviewed"` entry must supply at least one non-empty `source` or `rationale`.

File-specific fields:

- `tone-notes.json`: `rule` (`"third-tone-sandhi" | "bu-tone-sandhi" | "yi-tone-sandhi" | "neutral-tone"`), optional `example` (`string`).
- `study-tips.json`: `kind` (`"measure-word" | "character-component" | "usage-contrast" | "usage-hint"`), `match` (`{ hanzi?: string[]; itemIds?: string[]; grammarIds?: string[] }`).
- `fun-facts.json`: optional `hanzi` (`string`), optional `pinyin` (`string`).

## Attribution & Boundaries

- Every rendered tip appears inside `<Bubble>` with visible `"Study tip"` attribution (`data-slot="bubble-attribution"`).
- Printed pinyin is never altered or fabricated; sandhi notes describe spoken pronunciation only.
- Nothing in this directory depends on an LLM or remote service at runtime.
