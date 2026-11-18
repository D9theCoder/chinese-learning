#!/usr/bin/env python3
"""Validate one book under books/<book-id>/ without touching generated files.

Checks the JSON schemas, ID prefixes and uniqueness, lesson and appendix
references in book.json, page bounds, section order, content shapes, Unicode
normalisation, and the repository's exercise scoring contract. Structural
validation does not prove the transcription is accurate.

    check_book.py --book <book-id> [--root .]

Exit status is 1 when there are errors; warnings do not fail the run.
"""

import argparse
import json
import os
import re
import sys
import unicodedata

try:
    import jsonschema
except ImportError:
    raise SystemExit("jsonschema is required: pip install jsonschema")

TONE_DIGITS = re.compile(r"[A-Za-züÜ]+[1-5](?![0-9])")
ID_PATTERNS = {
    "section": r"-s\d{2}$",
    "vocabulary": r"-v\d{3}$",
    "text line": r"-t\d{3}$",
    "comprehension question": r"-q\d{2}$",
    "grammar point": r"-g\d{2}$",
    "grammar example": r"-ge\d{2}$",
    "exercise": r"-ex\d{2}$",
    "phonetics exercise": r"-pe\d{2}$",
    "expression": r"-exp\d{2}$",
}


class Report:
    def __init__(self):
        self.errors = []
        self.warnings = []
        self.human_verified = 0
        self.counts = {"sections": 0, "vocabulary": 0, "text lines": 0, "grammar points": 0, "exercises": 0}

    def error(self, message):
        self.errors.append(message)

    def warn(self, message):
        self.warnings.append(message)


def load(path, report):
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        report.error(f"{path}: file not found")
    except json.JSONDecodeError as exc:
        report.error(f"{path}: invalid JSON ({exc})")
    return None


def schema_check(data, schema, label, report):
    validator = jsonschema.Draft7Validator(schema)
    for error in sorted(validator.iter_errors(data), key=lambda e: list(e.absolute_path)):
        where = "/".join(str(part) for part in error.absolute_path) or "(root)"
        report.error(f"{label}: schema error at {where}: {error.message[:160]}")


def text_checks(value, label, report):
    """NFC and numeric-tone checks over every string in a value."""
    if isinstance(value, str):
        if value != unicodedata.normalize("NFC", value):
            report.warn(f"{label}: text is not NFC normalised")
        if "　" in value or "�" in value:
            report.warn(f"{label}: contains an ideographic space or replacement character")
    elif isinstance(value, list):
        for index, entry in enumerate(value):
            text_checks(entry, f"{label}[{index}]", report)
    elif isinstance(value, dict):
        for key, entry in value.items():
            text_checks(entry, f"{label}.{key}", report)


def check_pinyin(value, label, report):
    if isinstance(value, str) and TONE_DIGITS.search(value):
        report.warn(f"{label}: pinyin looks like tone numbers; the corpus keeps printed tone marks")


def make_registrar(report):
    seen = {}

    def register(item_id, kind, where):
        if not isinstance(item_id, str) or not item_id:
            report.error(f"{where}: {kind} has no id")
            return
        if item_id in seen:
            report.error(f"{where}: duplicate id {item_id} (also in {seen[item_id]})")
        else:
            seen[item_id] = where

    return register


def check_id(item_id, kind, lesson_id, where, report):
    if not isinstance(item_id, str):
        return
    if not item_id.startswith(lesson_id + "-"):
        report.error(f"{where}: {kind} id {item_id} must start with {lesson_id}-")
    elif not re.search(ID_PATTERNS[kind], item_id):
        report.warn(f"{where}: {kind} id {item_id} does not follow the usual pattern")


def check_record_source(record, lesson_range, where, report):
    source = record.get("source") if isinstance(record, dict) else None
    if not isinstance(source, dict):
        return
    page = source.get("pdf_page")
    if isinstance(page, int) and not lesson_range[0] <= page <= lesson_range[1]:
        report.error(f"{where}: source page {page} is outside the lesson pages {lesson_range[0]}-{lesson_range[1]}")


def check_section(section, lesson, lesson_range, scoring_check, register, report):
    where = f"{lesson['id']}/{section.get('id')}"
    report.counts["sections"] += 1
    register(section.get("id"), "section", where)
    check_id(section.get("id"), "section", lesson["id"], where, report)
    text_checks(section.get("content"), where, report)

    source = section.get("source", {})
    if source.get("source_id") != f"{lesson['book_id']}-pdf":
        report.error(f"{where}: source_id must be {lesson['book_id']}-pdf")
    page = source.get("pdf_page")
    if isinstance(page, int) and not lesson_range[0] <= page <= lesson_range[1]:
        report.error(f"{where}: pdf_page {page} is outside the lesson pages {lesson_range[0]}-{lesson_range[1]}")

    verification = section.get("verification", {})
    if verification.get("status") == "human_verified":
        report.human_verified += 1
    if verification.get("status") == "needs_review" and not verification.get("issues"):
        report.warn(f"{where}: needs_review without an explanation in issues")

    kind = section.get("type")
    content = section.get("content", {})
    if not isinstance(content, dict) or not content:
        report.warn(f"{where}: empty content")
        return

    if kind == "vocabulary":
        entries = content.get("entries")
        if not isinstance(entries, list) or not entries:
            report.error(f"{where}: vocabulary section needs content.entries")
            return
        for entry in entries:
            label = f"{where}/{entry.get('id')}"
            report.counts["vocabulary"] += 1
            register(entry.get("id"), "vocabulary", label)
            check_id(entry.get("id"), "vocabulary", lesson["id"], label, report)
            check_record_source(entry, lesson_range, label, report)
            check_pinyin(entry.get("pinyin"), label, report)
            for key in ("hanzi", "pinyin"):
                if not entry.get(key):
                    report.warn(f"{label}: {key} is missing; keep null only when the page has none")
    elif kind == "text":
        lines = content.get("lines")
        if not isinstance(lines, list) or not lines:
            report.error(f"{where}: text section needs content.lines")
            return
        for line in lines:
            label = f"{where}/{line.get('id')}"
            report.counts["text lines"] += 1
            register(line.get("id"), "text line", label)
            check_id(line.get("id"), "text line", lesson["id"], label, report)
            check_record_source(line, lesson_range, label, report)
            check_pinyin(line.get("pinyin"), label, report)
        for question in content.get("comprehension_questions", []):
            label = f"{where}/{question.get('id')}"
            register(question.get("id"), "comprehension question", label)
            check_id(question.get("id"), "comprehension question", lesson["id"], label, report)
    elif kind == "grammar":
        points = content.get("points")
        if not isinstance(points, list) or not points:
            report.error(f"{where}: grammar section needs content.points")
            return
        for point in points:
            label = f"{where}/{point.get('id')}"
            report.counts["grammar points"] += 1
            register(point.get("id"), "grammar point", label)
            check_id(point.get("id"), "grammar point", lesson["id"], label, report)
            for example in point.get("examples", []):
                if isinstance(example, dict) and example.get("id"):
                    register(example["id"], "grammar example", label)
                    check_id(example["id"], "grammar example", lesson["id"], label, report)
                    check_pinyin(example.get("pinyin"), label, report)
    elif kind in ("exercise", "phonetics"):
        exercises = content.get("exercises")
        if kind == "phonetics" and exercises is None:
            return  # phonetics sections may hold only notes or rules
        if not isinstance(exercises, list) or not exercises:
            report.error(f"{where}: {kind} section needs content.exercises")
            return
        for exercise in exercises:
            label = f"{where}/{exercise.get('id')}"
            report.counts["exercises"] += 1
            if exercise.get("id"):
                register(exercise["id"], "exercise", label)
                check_id(exercise["id"], "exercise" if kind == "exercise" else "phonetics exercise",
                         lesson["id"], label, report)
            if exercise.get("answer_status") == "not_provided" and exercise.get("answer") is not None:
                report.error(f"{label}: has an answer but answer_status is not_provided")
            scoring_check(exercise, label, {"errors": report.errors, "warnings": report.warnings})
    elif kind == "other":
        for expression in content.get("expressions", []):
            if isinstance(expression, dict) and expression.get("id"):
                label = f"{where}/{expression['id']}"
                register(expression["id"], "expression", label)
                check_id(expression["id"], "expression", lesson["id"], label, report)
                check_pinyin(expression.get("pinyin"), label, report)


def main():
    parser = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    parser.add_argument("--book", required=True)
    parser.add_argument("--root", default=".")
    args = parser.parse_args()

    root = os.path.abspath(args.root)
    sys.path.insert(0, os.path.join(root, "scripts"))
    try:
        from validate_corpus import validate_exercise_scoring  # type: ignore[import-not-found]
    except ImportError:
        raise SystemExit("cannot import scripts/validate_corpus.py from the repository root")

    report = Report()
    schemas = {}
    for name in ("book", "lesson", "appendix"):
        loaded = load(os.path.join(root, "schemas", f"{name}.schema.json"), report)
        if loaded is None:
            raise SystemExit("schemas are missing; run from the repository root")
        schemas[name] = loaded

    book_dir = os.path.join(root, "books", args.book)
    book = load(os.path.join(book_dir, "book.json"), report)
    if book is None:
        print("\n".join(f"ERROR   {m}" for m in report.errors))
        return 1
    schema_check(book, schemas["book"], "book.json", report)
    if book.get("id") != args.book:
        report.error(f"book.json: id {book.get('id')!r} does not match folder {args.book}")
    text_checks(book.get("title"), "book.json title", report)

    register = make_registrar(report)
    page_limit = book.get("physical_page_count", 0)
    mapping = book.get("printed_page_mapping", {})
    if book.get("copyright_licensing", {}).get("status") == "unverified":
        report.warn("book.json: copyright_licensing is still unverified; ask the owner before publishing")

    listed = {item.get("lesson_number"): item for item in book.get("lessons", [])}
    listed_ids = [item.get("id") for item in book.get("lessons", [])]
    coverage = book.get("coverage_status", {})
    if coverage.get("present_lessons_count") != len(listed_ids):
        report.error("book.json: coverage_status.present_lessons_count does not match lessons[]")
    if sorted(coverage.get("present_lesson_ids", [])) != sorted(listed_ids):
        report.error("book.json: coverage_status.present_lesson_ids does not match lessons[]")

    lessons_dir = os.path.join(book_dir, "lessons")
    files_on_disk = sorted(f for f in os.listdir(lessons_dir) if f.endswith(".json")) if os.path.isdir(lessons_dir) else []
    referenced = {os.path.basename(item.get("file", "")) for item in book.get("lessons", [])}
    for name in files_on_disk:
        if name not in referenced:
            report.error(f"lessons/{name}: not listed in book.json lessons[]")

    previous_end = 0
    for entry in sorted(book.get("lessons", []), key=lambda item: item.get("lesson_number", 0)):
        number = entry.get("lesson_number")
        lesson = load(os.path.join(book_dir, entry.get("file", "")), report)
        if lesson is None:
            continue
        label = entry.get("file", "")
        schema_check(lesson, schemas["lesson"], label, report)
        expected_id = f"{args.book}-l{number:02d}" if isinstance(number, int) else None
        if lesson.get("id") != entry.get("id") or lesson.get("id") != expected_id:
            report.error(f"{label}: id {lesson.get('id')} does not match book.json entry {entry.get('id')}")
        if lesson.get("book_id") != args.book:
            report.error(f"{label}: book_id must be {args.book}")
        if lesson.get("lesson_number") != number:
            report.error(f"{label}: lesson_number differs from book.json")
        register(lesson.get("id"), "lesson", label)

        source = lesson.get("source", {})
        if source.get("source_id") != f"{args.book}-pdf":
            report.error(f"{label}: source_id must be {args.book}-pdf")
        lesson_range = (source.get("pdf_page_start", 0), source.get("pdf_page_end", 0))
        book_range = (entry.get("pdf_page_start"), entry.get("pdf_page_end"))
        if lesson_range != book_range:
            report.error(f"{label}: page range {lesson_range} differs from book.json {book_range}")
        if not 1 <= lesson_range[0] <= lesson_range[1] <= page_limit:
            report.error(f"{label}: invalid pdf page range {lesson_range} for a {page_limit}-page book")
        if lesson_range[0] <= previous_end:
            report.error(f"{label}: pages overlap the previous lesson")
        previous_end = max(previous_end, lesson_range[1])
        if (source.get("printed_page_start"), source.get("printed_page_end")) != (
            entry.get("printed_page_start"), entry.get("printed_page_end")
        ):
            report.error(f"{label}: printed page range differs from book.json")
        text_checks(lesson.get("title"), f"{label} title", report)

        status = lesson.get("extraction", {}).get("status")
        sections = lesson.get("sections", [])
        if not sections:
            report.warn(f"{label}: no sections yet (extraction status {status})")
        elif status == "in_progress":
            report.warn(f"{label}: extraction status is still in_progress")
        if status == "verified":
            report.warn(f"{label}: extraction status verified is for the owner to set")

        previous_order = 0
        for section in sections:
            order = section.get("order", 0)
            if order <= previous_order:
                report.error(f"{label}: section {section.get('id')} order {order} is not strictly ascending")
            previous_order = order
            check_section(section, lesson, lesson_range, validate_exercise_scoring, register, report)

    for entry in book.get("appendices", []):
        appendix = load(os.path.join(book_dir, entry.get("file", "")), report)
        if appendix is None:
            continue
        label = entry.get("file", "")
        schema_check(appendix, schemas["appendix"], label, report)
        if appendix.get("id") != entry.get("id"):
            report.error(f"{label}: id differs from book.json")
        if appendix.get("book_id") != args.book:
            report.error(f"{label}: book_id must be {args.book}")
        register(appendix.get("id"), "appendix", label)
        text_checks(appendix.get("content"), label, report)
        if appendix.get("source", {}).get("pdf_page_end", 0) > page_limit:
            report.error(f"{label}: appendix pages run past the book's {page_limit} pages")
        if not appendix.get("content"):
            report.warn(f"{label}: appendix content is empty")
        appendix_source = appendix.get("source", {})
        if (appendix_source.get("pdf_page_start"), appendix_source.get("pdf_page_end")) != (
            entry.get("pdf_page_start"), entry.get("pdf_page_end")
        ):
            report.error(f"{label}: page range differs from book.json")

    first_pdf = mapping.get("first_printed_page_pdf")
    if isinstance(first_pdf, int) and listed:
        first_lesson = min(item.get("pdf_page_start", 10**6) for item in listed.values())
        if first_lesson < first_pdf:
            report.warn("book.json: a lesson starts before first_printed_page_pdf")

    for message in report.errors:
        print(f"ERROR   {message}")
    for message in report.warnings:
        print(f"WARNING {message}")
    if report.human_verified:
        print(
            f"NOTE    {report.human_verified} sections are human_verified; "
            "an AI transcription must never set that status"
        )
    counts = ", ".join(f"{value} {name}" for name, value in report.counts.items())
    print(
        f"\n{args.book}: {len(listed_ids)} lessons, {counts}; "
        f"{len(report.errors)} errors, {len(report.warnings)} warnings"
    )
    print("Passing means the files are well formed, not that the transcription is right.")
    return 1 if report.errors else 0


if __name__ == "__main__":
    sys.exit(main())
