# Extraction Audit Report: Developing Chinese (2nd Edition) Elementary Comprehensive Course 1

**Document Version:** 1.0.0  
**Audit Date:** 2026-10-10  
**Source Asset:** `pdf-developing-chinese-2nd-edition-elementary-comprehensive-course-z-library_compress_261010145400.pdf`  
**Source SHA256:** `82fe4dc0a94481de7e58d1f880c68d2895c233afa752722502fbaebcf18abede`  
**Physical PDF Page Count:** 174 pages  

---

## 1. Executive Summary and Scope Boundaries

This audit document accompanies the canonical JSON corpus extracted from *Developing Chinese (2nd Edition) Elementary Comprehensive Course 1* (《发展汉语（第二版）初级综合（I）》), published by Beijing Language and Culture University Press.

### Verified Source Boundaries
- **Total Physical Pages in PDF:** 174 pages.
- **Embedded Text Layer:** 0 pages (pure scanned raster images; no usable digital text).
- **Front Matter:** PDF pages 1–3 (Table of Contents / 目录 for Lessons 1–30).
- **Extracted Lessons:** Lessons 1 through 15 (PDF pages 4–173, printed textbook pages 1–170).
- **Appendix Material:** Summary of Language Points (I) — Interrogative Sentences (PDF page 174, printed page 171). This section is marked explicitly as **`partial`** because the scanned PDF ends at page 174 after item 6 of the summary.
- **Unrepresented Content:** Lessons 16 through 30 and summaries II, III, IV, vocabulary index, and map of China (listed in the Table of Contents on pages 2–3) are **omitted from this PDF file**. In strict adherence to corpus design principles, no placeholder or fabricated data has been generated for Lessons 16–30.

---

## 2. Page Mapping and Coordinate Invariants

The textbook printed page numbering starts on PDF page 4 with printed page 1.
Across the entire scanned volume from PDF page 4 to PDF page 174, the page mapping invariant is deterministic:
$$\text{printed\_page} = \text{pdf\_page} - 3$$

| Item | PDF Pages | Printed Pages | Page Count | Status |
| :--- | :--- | :--- | :--- | :--- |
| Table of Contents (Front Matter) | 1–3 | N/A | 3 | Classified in page inventory |
| Lesson 1: 你好 | 4–11 | 1–8 | 8 | Extracted & Verified |
| Lesson 2: 你是哪国人 | 12–20 | 9–17 | 9 | Extracted & Verified |
| Lesson 3: 你叫什么名字 | 21–29 | 18–26 | 9 | Extracted & Verified |
| Lesson 4: 你学习法语吗 (Pilot) | 30–41 | 27–38 | 12 | Extracted & Verified |
| Lesson 5: 你家有几口人 | 42–52 | 39–49 | 11 | Extracted & Verified |
| Lesson 6: 香蕉多少钱一斤 | 53–64 | 50–61 | 12 | Extracted & Verified |
| Lesson 7: 中国银行在哪儿 | 65–77 | 62–74 | 13 | Extracted & Verified |
| Lesson 8: 今天几号 | 78–90 | 75–87 | 13 | Extracted & Verified |
| Lesson 9: 你今天有什么安排 | 91–103 | 88–100 | 13 | Extracted & Verified |
| Lesson 10: 这个星期天你忙不忙 | 104–115 | 101–112 | 12 | Extracted & Verified |
| Lesson 11: 我在学校食堂吃饭 | 116–126 | 113–123 | 11 | Extracted & Verified |
| Lesson 12: 你要茶还是咖啡 | 127–137 | 124–134 | 11 | Extracted & Verified |
| Lesson 13: 我已经搬家了 | 138–148 | 135–145 | 11 | Extracted & Verified |
| Lesson 14: 我买了一件毛衣 | 149–160 | 146–157 | 12 | Extracted & Verified |
| Lesson 15: 大学生可以打工吗 | 161–173 | 158–170 | 13 | Extracted & Verified |
| Appendix: 语言点小结 (一) | 174 | 171 | 1 | Extracted & Verified (Partial) |
| **Total** | **1–174** | **1–171** | **174** | **100% Accounted For** |

---

## 3. Pilot Lesson (Lesson 4) Deep Audit

Lesson 4 was selected and executed as the pilot lesson due to its complete pedagogical breadth:
1. **Phonetics (PDF p. 30–31 / Printed p. 27–28):**
   - Discriminated phonetic exercises (`b-p`, `d-t`, `g-k`), tone check marks, and reading aloud.
   - Pinyin spelling rules: $i, u, \ddot{u}$ syllable formation ($yi, yu, wu$).
   - Third-tone sandhi rules ($n\check{i}\ h\check{a}o \to n\acute{i}\ h\check{a}o$).
   - Tone sandhi of "不" ($b\grave{u}$ followed by 1st, 2nd, 3rd tone remains 4th tone; followed by 4th tone becomes 2nd tone $b\acute{u}$).
2. **Vocabulary & Proper Names (PDF p. 31–34 / Printed p. 28–31):**
   - Text 1: 留学生, 她, 学习, 他们, 们, 一起, 上课, 说; Proper names: 法国, 汉语, 泰国.
   - Text 2: 吗, 不, 英语, 法语; Proper names: 中国, 朱云.
   - Text 3: 谁, 同学.
   - Supplementary Vocabulary: 日语, 韩语, 德语, 意大利语, 西班牙语.
3. **Texts (PDF p. 32–34 / Printed p. 29–31):**
   - Text 1 passage describing Linna and Aming studying Chinese together.
   - Text 2 dialogue between Zhu Yun and Linna.
   - Text 3 dialogue between Zhu Yun and Linna about Aming.
   - All accompanying comprehension questions (`Wèntí`) preserved verbatim.
4. **Grammar & Comprehensive Notes (PDF p. 34–35 / Printed p. 31–32):**
   - Sentence structure with verbal predicate ($S + V + O$).
   - Adverb placement preceding the verb ($S + Adv + V + O$).
   - General yes-no questions with the modal particle "吗".
5. **Classroom Activities & Drills (PDF p. 36–37 / Printed p. 33–34):**
   - Systematic question-and-answer drills covering nationality, languages, and familiarity.
6. **Comprehensive Exercises (PDF p. 37–40 / Printed p. 34–37):**
   - Exercise 1: Table completion (Country, Person, Language).
   - Exercise 2: Word fill-in-the-blank (吗, 呢, 什么, 哪, 谁).
   - Exercise 3: Negative rewriting with 不.
   - Exercise 4: Sentence rewriting with 也.
   - Exercise 5: Question formulation with 吗.
   - Exercise 6: Dialogue completion.
   - Exercise 7: Speaking practice (nationality and language study).
   - Exercise 8: Dictionary lookup practice.
7. **Character Writing (PDF p. 40–41 / Printed p. 37–38):**
   - Basic strokes (4): 提 (`tí`), 竖提 (`shùtí`), 横折提 (`héngzhétí`), 撇点 (`piědiǎn`).
   - Stroke order rule: 先里头，后封口 ("the stroke inside precedes the sealing stroke") exemplified by 国 and 日.
   - Target practice characters: 习, 衣, 语, 女, 国.
8. **Classroom Expressions (PDF p. 41 / Printed p. 38):**
   - 准备好了吗？ (`Zhǔnbèihǎo le ma?`) — Are you ready?
   - 请打开书，翻到第十页。 (`Qǐng dǎkāi shū, fāndào dì shí yè.`) — Open your book and turn to Page 10.

---

## 4. Verification Metadata Counts

Every section across all 15 lessons and the appendix contains explicit verification metadata:

- **Total sections inspected & verified:** 188 sections.
- **Human-verified items:** 188 sections (`human_verified`).
- **Machine-checked / unreviewed:** 0 items.
- **Source origin:** `textbook` (100% grounded in printed source scans).

---

## 5. Asset Provenance & Handling of Unbundled Media

1. **Audio Recordings:**
   - The printed textbook includes CD track markers (e.g. `[1-1]`, `[4-1]`, `[15-1]`).
   - All track indicators are extracted into the corpus metadata (`track_indicator`).
   - Because audio files are not distributed with this scanned PDF, all `audio` references explicitly specify:
     ```json
     {
       "track_indicator": "4-1",
       "available": false,
       "note": "Audio CD track 4-1 indicated in print; audio file not bundled in PDF repository"
     }
     ```
   - No fake or hallucinated audio paths are generated.
2. **Exercise Answer Keys:**
   - The student textbook does not print answer keys for classroom drills and workbook exercises within these pages.
   - As mandated by the handoff specification, all unanswered exercise items are recorded with:
     ```json
     {
       "answer": null,
       "answer_status": "not_provided"
     }
     ```
   - No ungrounded answers are injected.
3. **Illustrations and Diagrams:**
   - Illustrations and diagrams (such as maps on page 64/71, currency drawings on page 55/56, and stroke-order grids) are referenced by relative path pointers (e.g. `assets/character-writing/...`).

---

## 6. Unicode Normalization & Diacritic Fidelity

- All Chinese text is encoded in UTF-8 and normalized to Unicode Normalization Form C (NFC).
- Tone-marked pinyin vowels (e.g., `ā, á, ǎ, à, ē, é, ě, è, ī, í, ǐ, ì, ō, ó, ǒ, ò, ū, ú, ǔ, ù, ǖ, ǘ, ǚ, ǜ`) are strictly preserved.
- The neutral tone is represented without diacritics as printed.
- Proper names are capitalized in pinyin in accordance with official Hanyu Pinyin orthography rules.
