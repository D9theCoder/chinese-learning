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

import os
import sys
import unittest
import importlib.util

SCRIPT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../scripts"))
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

if __name__ == "__main__":
    unittest.main()
