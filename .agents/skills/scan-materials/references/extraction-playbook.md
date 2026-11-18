# Extraction playbook

How to read a textbook page reliably and turn it into records without
inventing anything.

## Reading pages

1. **One page at a time.** Render at 300 DPI, view the image, then write what is
   on it. Do not batch ten pages and transcribe from memory of the first.
2. **Use both sources when a text layer exists.** `pdftotext -layout -f N -l N`
   gives exact Hanzi and fast structure; the image decides tone marks, table
   cells, blanks, ruby layout and which line belongs to which speaker. When they
   disagree, the image wins, and the conflict goes in the ledger.
3. **Zoom for doubt.** Crop or re-render a region at 400 to 600 DPI for a
   tone mark, a variant character or a small footnote number. If still
   unreadable, mark `needs_review`.
4. **Layout cues.** Section headings (生词, 课文, 语言点, 练习), numbered
   items, `*` markers for supplementary words, speaker labels, track icons,
   boxed notes and shaded tables each tell you the section type.
5. **Page boundaries.** A table or dialogue can continue on the next page. Keep
   it in one section and give each record its own `source.pdf_page`.
6. **Printed page numbers.** Read them from the page; verify the offset on at
   least three pages in each lesson. Plates and unnumbered pages break the
   formula: set `printed_page` to `null` there and note it.

## Typical traps

| Trap | What to do |
| --- | --- |
| Pinyin from an OCR text layer (often drops or mixes tone marks, writes `u:` for `ü`) | Read the tone marks from the image; copy the glyphs as printed and normalise only to NFC |
| Tone numbers in the text layer (`ni3`) | The corpus holds printed tone marks, not numbers; re-read the image |
| Characters that look alike (已/己/巳, 未/末, 日/曰) | Check context and the image; ledger it |
| Simplified vs traditional | Copy as printed; never convert |
| Punctuation: full-width `，。？！：；（）` | Copy as printed; do not swap to ASCII |
| Ruby or inline pinyin above Hanzi | Pinyin goes in the `pinyin` field, Hanzi in `hanzi` |
| Word with several meanings, numbered senses | One entry; join the printed senses, keep the book's wording |
| Slash alternatives (`我学习英语。/ 我不学习英语。`) | Keep the slash string as printed |
| Optional or omitted syllable `(的)` | Keep the brackets |
| Dialogue with two speakers per line | One record per speaker turn |
| Footnote or note mark `①` | Keep the mark; put the note text in the nearest `notes` or section |

## Uncertainty and the review ledger

For each doubt, append to the ledger (outside the repo):

```
l04  PDF 32 / printed 29  v012 pinyin  tone on 2nd syllable unclear (ǎ vs à); chose "ǎ"
```

and put the same sentence in the record's `verification.issues`, with
`status: "needs_review"`. A dozen needs-review records are fine; one silent
guess is not. Report ledger totals to the user.

When two printed sources conflict (the prompt says one thing, the key another,
the vocabulary list a third), **stop and report**. Do not choose. Copy each as
printed if the schema allows both; otherwise leave the contested field `null`.

Printing errors: keep the printed text. Add
`issues: ["Printed 'xyz'; likely 'xyw' — not changed"]`. Corrections happen in a
separate, reviewed change.

## Exercises and answer keys

Scoring decides how the app grades. Only mark an exercise scorable when answers
are printed. The repo contract (enforced by `check_book.py`):

| `answer_status` | meaning | requires |
| --- | --- | --- |
| `provided` | answers present in the record | at least one real answer; `scoring` with a mode and `answer_provenance` |
| `not_provided` | no answers in the record | **no** answers anywhere, `answer: null` |

Scoring modes: `exact_items`, `multi_blank`, `matching`, `ordering`, `table`,
`transcript_match`, `self_rated`, `none`. Scorable modes need `items` carrying
`answers`, except `table` which carries them in `rows`. Writing and "other"
tasks must not use a correctness score.

`answer_provenance`:

- `source`: printed in the book (an answer key page, or printed completed
  example answers). Cite the page in `source` when you can.
- `owner_authored`: the owner supplied it; record who and when in a note.
- `derived`: computed from other printed content (for example a transcript the
  exercise asks to copy). Flag it in `issues`.

Never write an answer from your own knowledge of Chinese. If the book prints no
key, the exercise is `not_provided`, scoring mode `none` or omitted, and the
learner can still study the prompt. If the user later supplies a key, add it in a
separate pass and re-run the check.

Match answer keys to exercise ids by the printed lesson and exercise numbers, not
by position. Answer keys often sit in a back appendix; transcribe them into the
exercises, not into a separate file, and note the key's pages in `source`.

## Order of work

1. Plan sections for the whole lesson first (title, type, pages), then fill them.
2. Vocabulary, then texts, then grammar, then exercises: later sections
   cross-reference earlier ones, and you will see the vocabulary the book
   assumes.
3. Run `check_book.py` after every lesson.
4. Re-read each page once against your JSON before moving on: count items, check
   numbering, and compare the last entry of each list against the page.

## Privacy and hygiene

- Rendered pages and any notes that quote long passages stay in a private
  directory outside the repo. Do not use page images in commits, PRs or
  screenshots.
- Do not send pages to online OCR or translation services.
- Reports quote at most a short phrase to identify a record.
- Do not read or modify `books/dc2-ec1`, except as a format reference.
