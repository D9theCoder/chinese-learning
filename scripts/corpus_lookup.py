#!/usr/bin/env python3
"""
corpus_lookup.py
Deterministic structured retrieval API for the Chinese Textbook Corpus.
Designed for Hermes Agent and the Chinese Learning Website.
Retrieves targeted items using indexes without loading the entire corpus.
"""

import os
import re
import json
from typing import Dict, Any, List, Optional

CORPUS_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

def _get_corpus_root() -> str:
    return os.environ.get("CHINESE_CORPUS_ROOT", CORPUS_ROOT)

def _split_lesson_id(record_id: str) -> Optional[tuple]:
    """Returns (book_id, lesson_number) for any ID inside a lesson, or None.

    The book is found from manifest.json rather than by splitting the ID, so
    book IDs of any shape work. The longest matching book ID wins.
    """
    manifest_path = os.path.join(_get_corpus_root(), "manifest.json")
    if not os.path.exists(manifest_path):
        return None
    with open(manifest_path, "r", encoding="utf-8") as f:
        books = sorted((b["id"] for b in json.load(f).get("books", [])), key=len, reverse=True)
    for book_id in books:
        match = re.match(rf"^{re.escape(book_id)}-l(\d{{2}})(?:-|$)", record_id)
        if match:
            return book_id, int(match.group(1))
    return None


def get_lesson(book_id: str, lesson_number: int) -> Optional[Dict[str, Any]]:
    """
    Retrieve full structured lesson by book_id and lesson_number.
    E.g. get_lesson("dc2-ec1", 4)
    """
    corpus_root = _get_corpus_root()
    lesson_file = os.path.join(corpus_root, "books", book_id, "lessons", f"l{lesson_number:02d}.json")
    if not os.path.exists(lesson_file):
        return None
    with open(lesson_file, "r", encoding="utf-8") as f:
        return json.load(f)

def get_section(section_id: str) -> Optional[Dict[str, Any]]:
    """
    Retrieve a specific section by its stable ID (e.g. 'dc2-ec1-l04-s03').
    Parses lesson number directly from section_id to perform targeted lookup.
    """
    located = _split_lesson_id(section_id)
    if not located:
        return None
    book_id, lesson_num = located
    lesson = get_lesson(book_id, lesson_num)
    if not lesson:
        return None
    for section in lesson.get("sections", []):
        if section.get("id") == section_id:
            return section
    return None

def lookup_vocabulary(hanzi: str, lesson_number: Optional[int] = None) -> List[Dict[str, Any]]:
    """
    Fast lookup of vocabulary by Hanzi characters using vocabulary-index.json.
    Optionally filters by lesson_number.
    """
    corpus_root = _get_corpus_root()
    index_path = os.path.join(corpus_root, "generated", "vocabulary-index.json")
    if not os.path.exists(index_path):
        raise FileNotFoundError(f"Vocabulary index not found at {index_path}. Run build_indexes.py first.")
    
    with open(index_path, "r", encoding="utf-8") as f:
        index_data = json.load(f)
    
    results = []
    for entry in index_data.get("entries", []):
        if entry.get("hanzi") == hanzi:
            if lesson_number is None or entry.get("lesson_number") == lesson_number:
                results.append(entry)
    return results

def search_grammar(term: str) -> List[Dict[str, Any]]:
    """
    Search grammar topics and explanations using grammar-index.json.
    Matches substring across topic_zh, topic_en, and explanation.
    """
    corpus_root = _get_corpus_root()
    index_path = os.path.join(corpus_root, "generated", "grammar-index.json")
    if not os.path.exists(index_path):
        raise FileNotFoundError(f"Grammar index not found at {index_path}. Run build_indexes.py first.")
    
    with open(index_path, "r", encoding="utf-8") as f:
        index_data = json.load(f)
    
    term_lower = term.lower()
    matches = []
    for point in index_data.get("entries", []):
        zh_match = term in (point.get("topic_zh") or "") or term in (point.get("explanation_zh") or "")
        en_match = term_lower in (point.get("topic_en") or "").lower() or term_lower in (point.get("explanation_en") or "").lower()
        if zh_match or en_match:
            matches.append(point)
    return matches

def search_sentences(query: str) -> List[Dict[str, Any]]:
    """
    Search dialogue turns, passages, and examples using sentence-index.json.
    """
    corpus_root = _get_corpus_root()
    index_path = os.path.join(corpus_root, "generated", "sentence-index.json")
    if not os.path.exists(index_path):
        raise FileNotFoundError(f"Sentence index not found at {index_path}. Run build_indexes.py first.")
    
    with open(index_path, "r", encoding="utf-8") as f:
        index_data = json.load(f)
    
    query_lower = query.lower()
    matches = []
    for s in index_data.get("entries", []):
        if query in (s.get("hanzi") or "") or query_lower in (s.get("pinyin") or "").lower():
            matches.append(s)
    return matches

def get_exercise(exercise_id: str) -> Optional[Dict[str, Any]]:
    """
    Direct lookup of an exercise item by ID without scanning entire corpus.
    E.g. get_exercise('dc2-ec1-l04-ex02')
    """
    located = _split_lesson_id(exercise_id)
    if not located:
        return None
    book_id, lesson_num = located
    lesson = get_lesson(book_id, lesson_num)
    if not lesson:
        return None
    for section in lesson.get("sections", []):
        if section.get("type") in ("exercise", "phonetics"):
            for ex in section.get("content", {}).get("exercises", []):
                if ex.get("id") == exercise_id:
                    return {
                        "exercise": ex,
                        "section_id": section.get("id"),
                        "source": section.get("source")
                    }
    return None

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Corpus Lookup CLI")
    subparsers = parser.add_subparsers(dest="cmd")

    p_lesson = subparsers.add_parser("lesson")
    p_lesson.add_argument("--book", default="dc2-ec1")
    p_lesson.add_argument("--number", type=int, required=True)

    p_vocab = subparsers.add_parser("vocab")
    p_vocab.add_argument("hanzi")
    p_vocab.add_argument("--lesson", type=int, default=None)

    p_grammar = subparsers.add_parser("grammar")
    p_grammar.add_argument("term")

    p_sent = subparsers.add_parser("sentence")
    p_sent.add_argument("query")

    p_sec = subparsers.add_parser("section")
    p_sec.add_argument("section_id")

    args = parser.parse_args()
    if args.cmd == "lesson":
        res = get_lesson(args.book, args.number)
        print(json.dumps(res, ensure_ascii=False, indent=2) if res else "Not found")
    elif args.cmd == "vocab":
        res = lookup_vocabulary(args.hanzi, args.lesson)
        print(json.dumps(res, ensure_ascii=False, indent=2))
    elif args.cmd == "grammar":
        res = search_grammar(args.term)
        print(json.dumps(res, ensure_ascii=False, indent=2))
    elif args.cmd == "sentence":
        res = search_sentences(args.query)
        print(json.dumps(res, ensure_ascii=False, indent=2))
    elif args.cmd == "section":
        res = get_section(args.section_id)
        print(json.dumps(res, ensure_ascii=False, indent=2) if res else "Not found")
    else:
        parser.print_help()
