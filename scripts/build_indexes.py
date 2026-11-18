#!/usr/bin/env python3
"""
build_indexes.py
Generates deterministic, sorted indexes from canonical corpus files:
- generated/vocabulary-index.json
- generated/grammar-index.json
- generated/sentence-index.json

Books are discovered from manifest.json (in manifest order); every index entry
carries the `book_id` it came from. The indexes are written for the whole corpus.

Idempotent: running multiple times on unchanged corpus produces identical output.
"""

import os
import sys
import json
import unicodedata

def nfc(text):
    if text is None:
        return None
    return unicodedata.normalize('NFC', text)

def read_json(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def book_lessons(corpus_root):
    """Yields (book_order, lesson) for every lesson of every manifest book."""
    manifest = read_json(os.path.join(corpus_root, "manifest.json"))
    for book_order, ref in enumerate(manifest["books"]):
        lessons_dir = os.path.join(os.path.dirname(os.path.join(corpus_root, ref["path"])), "lessons")
        for fname in sorted(f for f in os.listdir(lessons_dir) if f.endswith(".json")):
            yield book_order, read_json(os.path.join(lessons_dir, fname))


def build_indexes(corpus_root):
    generated_dir = os.path.join(corpus_root, "generated")
    os.makedirs(generated_dir, exist_ok=True)

    vocab_entries = []
    grammar_entries = []
    sentence_entries = []
    book_order_of = {}

    for book_order, lesson in book_lessons(corpus_root):
        book_id = lesson["book_id"]
        book_order_of[book_id] = book_order
        lesson_id = lesson["id"]
        lesson_num = lesson["lesson_number"]
        lesson_title = lesson["title"]["zh"]

        for section in lesson.get("sections", []):
            sec_id = section["id"]
            sec_type = section["type"]
            sec_source = section["source"]

            # Vocabulary
            if sec_type == "vocabulary":
                content = section.get("content", {})
                for entry in content.get("entries", []):
                    vocab_entries.append({
                        "id": entry["id"],
                        "hanzi": entry["hanzi"],
                        "pinyin": entry["pinyin"],
                        "part_of_speech": entry.get("part_of_speech", []),
                        "definitions": entry.get("definitions", {}),
                        "group": entry.get("group", "main"),
                        "book_id": book_id,
                        "lesson_id": lesson_id,
                        "lesson_number": lesson_num,
                        "lesson_title": lesson_title,
                        "section_id": sec_id,
                        "source": entry.get("source", sec_source)
                    })

            # Grammar
            elif sec_type == "grammar":
                content = section.get("content", {})
                for point in content.get("points", []):
                    examples = []
                    for ex in point.get("examples", []):
                        examples.append({
                            "id": ex.get("id"),
                            "hanzi": ex.get("hanzi"),
                            "pinyin": ex.get("pinyin"),
                            "translation": ex.get("translation")
                        })
                        if ex.get("hanzi"):
                            sentence_entries.append({
                                "id": ex.get("id", f"{point['id']}-ex"),
                                "sentence_type": "grammar_example",
                                "hanzi": ex["hanzi"],
                                "pinyin": ex.get("pinyin"),
                                "translation": ex.get("translation"),
                                "speaker": None,
                                "book_id": book_id,
                                "lesson_id": lesson_id,
                                "lesson_number": lesson_num,
                                "lesson_title": lesson_title,
                                "section_id": sec_id,
                                "source": sec_source
                            })
                    grammar_entries.append({
                        "id": point["id"],
                        "topic_zh": point.get("topic_zh"),
                        "topic_en": point.get("topic_en"),
                        "explanation_zh": point.get("explanation_zh"),
                        "explanation_en": point.get("explanation_en"),
                        "table": point.get("table"),
                        "examples": examples,
                        "book_id": book_id,
                        "lesson_id": lesson_id,
                        "lesson_number": lesson_num,
                        "lesson_title": lesson_title,
                        "section_id": sec_id,
                        "source": sec_source
                    })

            # Text (dialogues / passages)
            elif sec_type == "text":
                content = section.get("content", {})
                subtype = content.get("subtype", "text")
                for line in content.get("lines", []):
                    sentence_entries.append({
                        "id": line["id"],
                        "sentence_type": f"text_{subtype}",
                        "hanzi": line["hanzi"],
                        "pinyin": line.get("pinyin"),
                        "speaker": line.get("speaker"),
                        "translation": line.get("translation"),
                        "book_id": book_id,
                        "lesson_id": lesson_id,
                        "lesson_number": lesson_num,
                        "lesson_title": lesson_title,
                        "section_id": sec_id,
                        "source": line.get("source", sec_source)
                    })
                for q in content.get("comprehension_questions", []):
                    if q.get("question_zh"):
                        sentence_entries.append({
                            "id": q["id"],
                            "sentence_type": "comprehension_question",
                            "hanzi": q["question_zh"],
                            "pinyin": q.get("question_pinyin"),
                            "speaker": None,
                            "translation": None,
                            "book_id": book_id,
                            "lesson_id": lesson_id,
                            "lesson_number": lesson_num,
                            "lesson_title": lesson_title,
                            "section_id": sec_id,
                            "source": q.get("source", sec_source)
                        })

            # Classroom expressions / Other
            elif sec_type == "other":
                content = section.get("content", {})
                for exp in content.get("expressions", []):
                    if exp.get("hanzi"):
                        sentence_entries.append({
                            "id": exp["id"],
                            "sentence_type": "classroom_expression",
                            "hanzi": exp["hanzi"],
                            "pinyin": exp.get("pinyin"),
                            "translation": exp.get("english"),
                            "speaker": None,
                            "book_id": book_id,
                            "lesson_id": lesson_id,
                            "lesson_number": lesson_num,
                            "lesson_title": lesson_title,
                            "section_id": sec_id,
                            "source": sec_source
                        })

    # Sort deterministically: manifest book order, then lesson number
    # pinyin may be null where the source prints none; None cannot be compared with str
    vocab_entries.sort(key=lambda x: (x["hanzi"], x["pinyin"] or "", x["id"]))
    grammar_entries.sort(key=lambda x: (book_order_of[x["book_id"]], x["lesson_number"], x["id"]))
    sentence_entries.sort(key=lambda x: (book_order_of[x["book_id"]], x["lesson_number"], x["id"]))

    vocab_file = os.path.join(generated_dir, "vocabulary-index.json")
    with open(vocab_file, "w", encoding="utf-8") as f:
        json.dump({
            "index_type": "vocabulary",
            "total_count": len(vocab_entries),
            "generated_at": "2026-10-10T10:00:00Z",
            "entries": vocab_entries
        }, f, ensure_ascii=False, indent=2)

    grammar_file = os.path.join(generated_dir, "grammar-index.json")
    with open(grammar_file, "w", encoding="utf-8") as f:
        json.dump({
            "index_type": "grammar",
            "total_count": len(grammar_entries),
            "generated_at": "2026-10-10T10:00:00Z",
            "entries": grammar_entries
        }, f, ensure_ascii=False, indent=2)

    sentence_file = os.path.join(generated_dir, "sentence-index.json")
    with open(sentence_file, "w", encoding="utf-8") as f:
        json.dump({
            "index_type": "sentences",
            "total_count": len(sentence_entries),
            "generated_at": "2026-10-10T10:00:00Z",
            "entries": sentence_entries
        }, f, ensure_ascii=False, indent=2)

    print(f"Generated vocabulary index: {len(vocab_entries)} entries -> {vocab_file}")
    print(f"Generated grammar index: {len(grammar_entries)} points -> {grammar_file}")
    print(f"Generated sentence index: {len(sentence_entries)} sentences -> {sentence_file}")

if __name__ == "__main__":
    corpus_dir = "chinese-corpus"
    if len(sys.argv) > 1:
        corpus_dir = sys.argv[1]
    build_indexes(corpus_dir)
