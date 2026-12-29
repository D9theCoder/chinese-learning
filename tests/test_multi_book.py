#!/usr/bin/env python3
"""Checks that the corpus tools discover every manifest book.

Each test builds a throwaway copy of the corpus with a second book, so nothing
under books/ is touched. The second book is longer than 174 pages and has a
lesson 31, to show the schemas no longer cap either; its own page count still
bounds its pages.
"""

import contextlib
import copy
import io
import json
import os
import shutil
import sys
import tempfile
import unittest

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(REPO, "scripts"))

import build_indexes  # noqa: E402
import corpus_lookup  # noqa: E402
import validate_corpus  # noqa: E402

SECOND = "second-book"
PAGES = 200


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, indent=2)


def read(path):
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)


def second_book():
    """A one-lesson book whose lesson number and pages exceed the old caps."""
    source = {"source_id": f"{SECOND}-pdf", "pdf_page": 199, "printed_page": 190}
    verification = {"status": "machine_checked", "source_origin": "textbook", "issues": []}
    lesson_id = f"{SECOND}-l31"
    lesson = {
        "schema_version": "1.0.0",
        "id": lesson_id,
        "book_id": SECOND,
        "lesson_number": 31,
        "title": {"zh": "测试课", "en": "Test lesson"},
        "source": {
            "source_id": f"{SECOND}-pdf",
            "pdf_page_start": 198,
            "pdf_page_end": 200,
            "printed_page_start": 189,
            "printed_page_end": 191,
        },
        "extraction": {"status": "completed", "method": "test", "extracted_date": "2026-11-18"},
        "sections": [
            {
                "id": f"{lesson_id}-s01",
                "type": "vocabulary",
                "order": 1,
                "source": source,
                "verification": verification,
                "content": {
                    "entries": [
                        {
                            "id": f"{lesson_id}-v001",
                            "item_number": 1,
                            "hanzi": "测试",
                            "pinyin": "cèshì",
                            "part_of_speech": ["v."],
                            "definitions": {"en": "to test"},
                            "group": "main",
                            "source": source,
                            "verification": verification,
                        }
                    ]
                },
            }
        ],
    }
    book = {
        "schema_version": "1.0.0",
        "id": SECOND,
        "title": {"zh": "测试", "en": "Second test book"},
        "edition": "1st",
        "course_name": "Test",
        "source_pdf": {"filename": "x.pdf", "physical_page_count": PAGES, "sha256": "0" * 64},
        "physical_page_count": PAGES,
        "languages": ["zh-Hans", "en"],
        "printed_page_mapping": {
            "formula": "printed_page = pdf_page - 9",
            "first_printed_page_pdf": 198,
            "last_printed_page_pdf": 200,
            "front_matter_pages": [1],
        },
        "coverage_status": {
            "total_planned_lessons_in_toc": 1,
            "present_lessons_count": 1,
            "present_lesson_ids": [lesson_id],
            "notes": "test",
        },
        "lessons": [
            {
                "lesson_number": 31,
                "id": lesson_id,
                "file": "lessons/l31.json",
                "title": {"zh": "测试课", "en": "Test lesson"},
                "pdf_page_start": 198,
                "pdf_page_end": 200,
                "printed_page_start": 189,
                "printed_page_end": 191,
            }
        ],
        "appendices": [],
        "copyright_licensing": {"status": "unverified", "notice": "test", "commercial_use_permitted": False},
    }
    return book, lesson


def run_quietly(function, *args):
    with contextlib.redirect_stdout(io.StringIO()):
        return function(*args)


class MultiBookTests(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp(prefix="multi-book-")
        self.addCleanup(shutil.rmtree, self.root, True)
        for name in ("schemas", "reports", "generated"):
            shutil.copytree(os.path.join(REPO, name), os.path.join(self.root, name))
        shutil.copy(os.path.join(REPO, "manifest.json"), self.root)
        shutil.copytree(os.path.join(REPO, "books", "dc2-ec1"), os.path.join(self.root, "books", "dc2-ec1"))
        self.book, self.lesson = second_book()
        self.write_second()
        manifest = read(os.path.join(self.root, "manifest.json"))
        manifest["books"] = [book for book in manifest["books"] if book["id"] == "dc2-ec1"]
        manifest["books"].append(
            {
                "id": SECOND,
                "title": "Second test book",
                "path": f"books/{SECOND}/book.json",
                "lesson_count": 1,
                "coverage": "Lesson 31",
            }
        )
        write(os.path.join(self.root, "manifest.json"), manifest)

    def write_second(self):
        base = os.path.join(self.root, "books", SECOND)
        write(os.path.join(base, "book.json"), self.book)
        write(os.path.join(base, "lessons", "l31.json"), self.lesson)

    def validate(self):
        return run_quietly(validate_corpus.validate_corpus, self.root)

    def report(self):
        return read(os.path.join(self.root, "reports", "validation-report.json"))

    def build(self):
        run_quietly(build_indexes.build_indexes, self.root)

    def test_second_book_passes_beyond_the_old_caps(self):
        self.build()
        self.assertTrue(self.validate(), self.report()["errors"])
        summary = self.report()["summary"]
        self.assertEqual(summary["books_count"], 2)
        self.assertEqual(summary["lessons_count"], 16)

    def test_indexes_carry_book_ids_in_manifest_order(self):
        self.build()
        sentences = read(os.path.join(self.root, "generated", "sentence-index.json"))["entries"]
        vocabulary = read(os.path.join(self.root, "generated", "vocabulary-index.json"))["entries"]
        self.assertEqual({entry["book_id"] for entry in sentences}, {"dc2-ec1"})
        second = [entry for entry in vocabulary if entry["book_id"] == SECOND]
        self.assertEqual([entry["id"] for entry in second], [f"{SECOND}-l31-v001"])
        self.assertEqual(second[0]["lesson_number"], 31)
        self.assertEqual(sum(entry["book_id"] == "dc2-ec1" for entry in vocabulary), 501)

    def test_null_pinyin_with_a_shared_hanzi_sorts(self):
        entries = self.lesson["sections"][0]["content"]["entries"]
        twin = copy.deepcopy(entries[0])
        twin["id"] = f"{SECOND}-l31-v002"
        twin["pinyin"] = None
        entries.append(twin)
        self.write_second()
        self.build()
        vocabulary = read(os.path.join(self.root, "generated", "vocabulary-index.json"))["entries"]
        ids = [entry["id"] for entry in vocabulary if entry["hanzi"] == "测试"]
        self.assertEqual(ids, [f"{SECOND}-l31-v002", f"{SECOND}-l31-v001"])

    def test_index_build_is_idempotent(self):
        self.build()
        first = read(os.path.join(self.root, "generated", "vocabulary-index.json"))
        self.build()
        self.assertEqual(first, read(os.path.join(self.root, "generated", "vocabulary-index.json")))

    def test_page_beyond_the_books_own_count_fails(self):
        self.lesson["sections"][0]["content"]["entries"][0]["source"]["pdf_page"] = PAGES + 1
        self.write_second()
        self.build()
        self.assertFalse(self.validate())
        self.assertTrue(any("outside the book's pages" in error for error in self.report()["errors"]))

    def test_second_book_errors_are_reported(self):
        self.lesson["sections"][0]["content"]["entries"][0]["id"] = "dc2-ec1-l01-v001"
        self.write_second()
        self.build()
        self.assertFalse(self.validate())
        errors = " ".join(self.report()["errors"])
        self.assertIn("must start with", errors)
        self.assertIn("Duplicate global ID", errors)

    def test_unlisted_lesson_file_fails(self):
        extra = copy.deepcopy(self.lesson)
        write(os.path.join(self.root, "books", SECOND, "lessons", "l32.json"), extra)
        self.build()
        self.assertFalse(self.validate())
        self.assertTrue(any("not listed" in error for error in self.report()["errors"]))

    def test_stale_index_without_book_ids_fails(self):
        self.build()
        path = os.path.join(self.root, "generated", "grammar-index.json")
        index = read(path)
        for entry in index["entries"]:
            entry.pop("book_id")
        write(path, index)
        self.assertFalse(self.validate())
        self.assertTrue(any("no book_id" in error for error in self.report()["errors"]))

    def test_lookup_resolves_any_registered_book(self):
        os.environ["CHINESE_CORPUS_ROOT"] = self.root
        self.addCleanup(os.environ.pop, "CHINESE_CORPUS_ROOT", None)
        section = corpus_lookup.get_section(f"{SECOND}-l31-s01")
        self.assertIsNotNone(section)
        self.assertEqual(section["type"], "vocabulary")
        self.assertIsNotNone(corpus_lookup.get_section("dc2-ec1-l04-s03"))
        self.assertIsNone(corpus_lookup.get_section("unknown-book-l01-s01"))


if __name__ == "__main__":
    unittest.main()
