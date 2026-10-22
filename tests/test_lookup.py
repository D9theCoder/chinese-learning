#!/usr/bin/env python3
"""
test_lookup.py
Verifies that consumers (Hermes Agent, web app) can retrieve:
1. A specific lesson
2. A specific section by stable ID
3. A vocabulary item by Hanzi and filter by lesson
4. An exercise item by stable ID without reading the entire corpus
5. Grammar topics and sentences by keyword/pinyin
"""

import glob
import json
import os
import sys
import unittest
import importlib.util

SCRIPT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../scripts"))
REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
script_file = os.path.join(SCRIPT_DIR, "corpus_lookup.py")
spec = importlib.util.spec_from_file_location("corpus_lookup", script_file)
corpus_lookup = importlib.util.module_from_spec(spec)
sys.modules["corpus_lookup"] = corpus_lookup
spec.loader.exec_module(corpus_lookup)

get_lesson = corpus_lookup.get_lesson
get_section = corpus_lookup.get_section
lookup_vocabulary = corpus_lookup.lookup_vocabulary
search_grammar = corpus_lookup.search_grammar
search_sentences = corpus_lookup.search_sentences
get_exercise = corpus_lookup.get_exercise

sys.path.insert(0, SCRIPT_DIR)
from validate_corpus import validate_exercise_scoring  # noqa: E402

class TestCorpusRetrieval(unittest.TestCase):

    def test_get_lesson(self):
        lesson = get_lesson("dc2-ec1", 4)
        self.assertIsNotNone(lesson)
        self.assertEqual(lesson["id"], "dc2-ec1-l04")
        self.assertEqual(lesson["lesson_number"], 4)
        self.assertEqual(lesson["title"]["zh"], "你学习法语吗")
        self.assertEqual(lesson["source"]["printed_page_start"], 27)
        self.assertEqual(lesson["source"]["printed_page_end"], 38)
        self.assertGreater(len(lesson["sections"]), 10)

    def test_get_section(self):
        sec = get_section("dc2-ec1-l04-s03")
        self.assertIsNotNone(sec)
        self.assertEqual(sec["id"], "dc2-ec1-l04-s03")
        self.assertEqual(sec["type"], "vocabulary")
        entries = sec["content"]["entries"]
        self.assertTrue(any(e["hanzi"] == "留学生" for e in entries))

    def test_lookup_vocabulary(self):
        # Look up "学习"
        results = lookup_vocabulary("学习")
        self.assertGreater(len(results), 0)
        self.assertTrue(all(r["hanzi"] == "学习" for r in results))
        
        # Look up "学习" filtered to Lesson 4
        l4_results = lookup_vocabulary("学习", lesson_number=4)
        self.assertEqual(len(l4_results), 1)
        self.assertEqual(l4_results[0]["id"], "dc2-ec1-l04-v003")
        self.assertEqual(l4_results[0]["pinyin"], "xuéxí")

    def test_get_exercise(self):
        ex_data = get_exercise("dc2-ec1-l04-ex02")
        self.assertIsNotNone(ex_data)
        ex = ex_data["exercise"]
        self.assertEqual(ex["id"], "dc2-ec1-l04-ex02")
        self.assertEqual(ex["exercise_type"], "fill_in_the_blank")
        self.assertEqual(len(ex["items"]), 8)
        self.assertEqual(ex["items"][0]["prompt_zh"], "我学习汉语，你（ ）？")

    def test_search_grammar(self):
        matches = search_grammar("S+V+O")
        self.assertGreater(len(matches), 0)
        self.assertTrue(any(m["id"] == "dc2-ec1-l04-g01" for m in matches))

    def test_search_sentences(self):
        results = search_sentences("法国留学生")
        self.assertGreater(len(results), 0)
        self.assertTrue(any("林娜是法国留学生" in r["hanzi"] for r in results))

class TestPhoneticsExerciseRetrieval(unittest.TestCase):
    """Exercises printed in phonetics sections must resolve like regular ones.

    Phonetics sections carry their practice items under ``content.exercises``
    just like ``exercise`` sections do, so a canonical ``*-peNN`` ID must
    resolve through ``get_exercise`` with the same envelope as a ``*-exNN`` ID.
    """

    def mounted_lessons(self):
        lessons = []
        for lesson_path in sorted(
            glob.glob(os.path.join(REPO_ROOT, "books", "*", "lessons", "l*.json"))
        ):
            with open(lesson_path, "r", encoding="utf-8") as f:
                lessons.append((lesson_path, json.load(f)))
        return lessons

    def source_exercises(self, section_types):
        """Yield (exercise_id, section, lesson_path) from the canonical corpus."""
        for lesson_path, lesson in self.mounted_lessons():
            for section in lesson.get("sections", []):
                if section.get("type") not in section_types:
                    continue
                for ex in section.get("content", {}).get("exercises", []):
                    if ex.get("id"):
                        yield ex["id"], section, lesson_path

    def test_phonetics_exercise_matches_canonical_record(self):
        data = get_exercise("dc2-ec1-l04-pe01")
        self.assertIsNotNone(data, "dc2-ec1-l04-pe01 did not resolve")
        # The current Python envelope must be preserved exactly.
        self.assertEqual(sorted(data.keys()), ["exercise", "section_id", "source"])

        with open(
            os.path.join(REPO_ROOT, "books/dc2-ec1/lessons/l04.json"),
            "r",
            encoding="utf-8",
        ) as f:
            lesson = json.load(f)
        canonical_section = None
        canonical_exercise = None
        for section in lesson["sections"]:
            for ex in section.get("content", {}).get("exercises", []):
                if ex.get("id") == "dc2-ec1-l04-pe01":
                    canonical_section = section
                    canonical_exercise = ex

        self.assertIsNotNone(canonical_exercise, "canonical pe01 record is missing")
        self.assertEqual(canonical_section["type"], "phonetics")
        self.assertEqual(data["exercise"], canonical_exercise)
        self.assertEqual(data["section_id"], canonical_section["id"])
        self.assertEqual(data["section_id"], "dc2-ec1-l04-s01")
        self.assertEqual(data["source"], canonical_section["source"])
        self.assertEqual(data["exercise"]["number"], 1)
        self.assertEqual(data["exercise"]["prompt_zh"], "听读下面的音节")

    def test_all_mounted_phonetics_exercises_resolve(self):
        source = list(self.source_exercises({"phonetics"}))
        # Guard against a vacuous pass when the corpus is not mounted.
        self.assertGreater(len(source), 0, "no phonetics exercises found")

        unresolved = [ex_id for ex_id, _, _ in source if get_exercise(ex_id) is None]
        self.assertEqual(unresolved, [], f"unresolved phonetics exercises: {unresolved}")

        for ex_id, section, lesson_path in source:
            with self.subTest(exercise_id=ex_id, lesson=os.path.basename(lesson_path)):
                data = get_exercise(ex_id)
                self.assertIsNotNone(data)
                self.assertEqual(sorted(data.keys()), ["exercise", "section_id", "source"])
                self.assertEqual(data["exercise"]["id"], ex_id)
                self.assertEqual(data["section_id"], section["id"])
                self.assertEqual(data["source"], section.get("source"))

    def test_regular_exercises_preserve_shape_and_values(self):
        source = list(self.source_exercises({"exercise"}))
        self.assertGreater(len(source), 0, "no regular exercises found")

        for ex_id, section, lesson_path in source:
            with self.subTest(exercise_id=ex_id, lesson=os.path.basename(lesson_path)):
                data = get_exercise(ex_id)
                self.assertIsNotNone(data, f"{ex_id} no longer resolves")
                self.assertEqual(sorted(data.keys()), ["exercise", "section_id", "source"])
                self.assertEqual(data["exercise"]["id"], ex_id)
                self.assertEqual(data["section_id"], section["id"])
                self.assertEqual(data["source"], section.get("source"))

        # Exact values for the documented regular control.
        control = get_exercise("dc2-ec1-l04-ex02")
        self.assertEqual(sorted(control.keys()), ["exercise", "section_id", "source"])
        self.assertEqual(control["exercise"]["id"], "dc2-ec1-l04-ex02")
        self.assertEqual(control["exercise"]["exercise_type"], "fill_in_the_blank")
        self.assertEqual(len(control["exercise"]["items"]), 8)
        self.assertEqual(
            control["exercise"]["items"][0]["prompt_zh"], "我学习汉语，你（ ）？"
        )
        self.assertEqual(control["section_id"], "dc2-ec1-l04-s13")
        self.assertEqual(control["source"]["source_id"], "dc2-ec1-pdf")

    def test_phonetics_rules_are_not_returned_as_exercises(self):
        # Phonetic *notes* (`*-prNN`) are not practice items. They live in a
        # phonetics section but outside `content.exercises`, so `get_exercise`
        # must not invent a record for them.
        for _, lesson in self.mounted_lessons():
            for section in lesson.get("sections", []):
                if section.get("type") != "phonetics":
                    continue
                rules = section.get("content", {}).get("rules", [])
                if not rules:
                    continue
                with self.subTest(section_id=section["id"]):
                    # The section itself carries no exercises; rules are not
                    # addressable through the exercise envelope.
                    self.assertNotIn("exercises", section.get("content", {}))
                    for rule in rules:
                        if rule.get("id"):
                            self.assertIsNone(get_exercise(rule["id"]))

    def test_lookup_misses_still_return_none(self):
        for exercise_id in (
            "dc2-ec1-l04-pe99",  # missing phonetics exercise
            "dc2-ec1-l04-v003",  # vocabulary ID, not an exercise
            "dc2-ec1-l16-ex01",  # lesson 16 is not mounted
            "not-an-id",  # malformed
        ):
            with self.subTest(exercise_id=exercise_id):
                self.assertIsNone(get_exercise(exercise_id))

class TestExerciseScoringValidation(unittest.TestCase):

    def report(self):
        return {"errors": []}

    def test_scorable_exercise_without_answers_is_rejected(self):
        report = self.report()
        validate_exercise_scoring(
            {
                "id": "dc2-ec1-l04-ex02",
                "exercise_type": "fill_in_the_blank",
                "scoring": {"mode": "exact_items"},
                "answer_provenance": "owner_authored",
            },
            "l04.json: Exercise dc2-ec1-l04-ex02",
            report,
        )
        self.assertTrue(any("no answers" in error for error in report["errors"]))

    def test_duplicate_item_ids_are_rejected(self):
        report = self.report()
        validate_exercise_scoring(
            {
                "id": "dc2-ec1-l04-ex02",
                "exercise_type": "fill_in_the_blank",
                "scoring": {"mode": "exact_items"},
                "answer_provenance": "owner_authored",
                "answer_status": "provided",
                "items": [
                    {"id": "same-id", "answers": ["呢"]},
                    {"id": "same-id", "answers": ["吗"]},
                ],
            },
            "l04.json: Exercise dc2-ec1-l04-ex02",
            report,
        )
        self.assertTrue(any("duplicate item ID" in error for error in report["errors"]))

    def test_missing_provenance_is_rejected(self):
        report = self.report()
        validate_exercise_scoring(
            {
                "id": "dc2-ec1-l04-ex02",
                "exercise_type": "fill_in_the_blank",
                "scoring": {"mode": "exact_items"},
                "items": [{"id": "dc2-ec1-l04-ex02-i01", "answers": ["呢"]}],
            },
            "l04.json: Exercise dc2-ec1-l04-ex02",
            report,
        )
        self.assertTrue(
            any("answer_provenance" in error for error in report["errors"])
        )

    def test_provided_status_without_answers_is_rejected(self):
        report = self.report()
        validate_exercise_scoring(
            {
                "id": "dc2-ec1-l04-ex02",
                "exercise_type": "fill_in_the_blank",
                "answer_status": "provided",
            },
            "l04.json: Exercise dc2-ec1-l04-ex02",
            report,
        )
        self.assertTrue(
            any("answer_status is provided" in error for error in report["errors"])
        )

    def test_scorable_exercise_without_items_is_rejected(self):
        report = self.report()
        validate_exercise_scoring(
            {
                "id": "dc2-ec1-l04-ex02",
                "exercise_type": "fill_in_the_blank",
                "scoring": {"mode": "exact_items"},
                "answer_provenance": "owner_authored",
                "answer_status": "provided",
                "answers": ["呢"],
            },
            "l04.json: Exercise dc2-ec1-l04-ex02",
            report,
        )
        self.assertTrue(
            any("needs item records" in error for error in report["errors"])
        )

    def test_table_answer_on_prefilled_cell_is_rejected(self):
        report = self.report()
        validate_exercise_scoring(
            {
                "id": "dc2-ec1-l04-ex01",
                "exercise_type": "table_completion",
                "scoring": {"mode": "table"},
                "answer_provenance": "owner_authored",
                "answer_status": "provided",
                "rows": [
                    {"country": "中国", "answers": {"country": ["中国"]}},
                ],
            },
            "l04.json: Exercise dc2-ec1-l04-ex01",
            report,
        )
        self.assertTrue(
            any("prefilled cell" in error for error in report["errors"])
        )

    def test_table_prefilled_example_row_and_keyed_blanks_are_allowed(self):
        report = self.report()
        validate_exercise_scoring(
            {
                "id": "dc2-ec1-l04-ex01",
                "exercise_type": "table_completion",
                "scoring": {"mode": "table"},
                "answer_provenance": "source",
                "answer_status": "provided",
                "rows": [
                    {
                        "country": "中国 Zhōngguó",
                        "person": "中国人 Zhōngguó rén",
                        "language": "汉语 Hànyǔ",
                    },
                    {
                        "country": None,
                        "person": "韩国人 Hánguó rén",
                        "language": None,
                        "answers": {
                            "country": ["韩国"],
                            "language": ["韩语"],
                        },
                    },
                ],
            },
            "l04.json: Exercise dc2-ec1-l04-ex01",
            report,
        )
        self.assertEqual(report["errors"], [])

    def test_table_blank_cell_without_answer_is_rejected(self):
        report = self.report()
        validate_exercise_scoring(
            {
                "id": "dc2-ec1-l04-ex01",
                "exercise_type": "table_completion",
                "scoring": {"mode": "table"},
                "answer_provenance": "source",
                "answer_status": "provided",
                "rows": [
                    {
                        "country": None,
                        "person": "韩国人 Hánguó rén",
                        "language": None,
                        "answers": {"country": ["韩国"]},
                    },
                ],
            },
            "l04.json: Exercise dc2-ec1-l04-ex01",
            report,
        )
        self.assertTrue(
            any(
                "is blank but has no accepted answers" in error
                for error in report["errors"]
            )
        )

    def test_table_row_answers_must_be_an_object(self):
        report = self.report()
        validate_exercise_scoring(
            {
                "id": "dc2-ec1-l04-ex01",
                "exercise_type": "table_completion",
                "scoring": {"mode": "table"},
                "answer_provenance": "source",
                "answer_status": "provided",
                "rows": [
                    {
                        "country": None,
                        "answers": ["韩国"],
                    },
                ],
            },
            "l04.json: Exercise dc2-ec1-l04-ex01",
            report,
        )
        self.assertTrue(
            any("answers must be an object" in error for error in report["errors"])
        )

    def test_writing_cannot_use_a_correctness_score(self):
        report = self.report()
        validate_exercise_scoring(
            {
                "id": "dc2-ec1-l05-ex01",
                "exercise_type": "writing",
                "scoring": {"mode": "exact_items"},
                "answer_provenance": "owner_authored",
                "answer_status": "provided",
                "items": [{"id": "dc2-ec1-l05-ex01-i01", "answers": ["好"]}],
            },
            "l05.json: Exercise dc2-ec1-l05-ex01",
            report,
        )
        self.assertTrue(
            any("cannot use a correctness score" in error for error in report["errors"])
        )


if __name__ == "__main__":
    unittest.main()
