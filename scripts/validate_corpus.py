#!/usr/bin/env python3
"""
validate_corpus.py
Validates the entire Chinese textbook corpus against:
- JSON Schemas (Draft-07)
- Global ID uniqueness
- Source page boundaries within each book's physical page count
- Every book registered in manifest.json (books are discovered, not fixed)
- Section ordering and local ordering
- Unicode NFC normalization
- Generated index referential integrity
- Verification status counts and missing asset reporting
Outputs reports/validation-report.json.
"""

import os
import sys
import json
import unicodedata
import jsonschema

SCORING_MODES = {
    "exact_items",
    "multi_blank",
    "matching",
    "ordering",
    "table",
    "transcript_match",
    "self_rated",
    "none",
}
SCORABLE_MODES = SCORING_MODES - {"self_rated", "none"}
ANSWER_PROVENANCE = {"source", "owner_authored", "derived"}


def non_empty_strings(value):
    return isinstance(value, list) and any(
        isinstance(entry, str) and entry.strip() for entry in value
    )


def blank_cell(value):
    return value is None or (isinstance(value, str) and not value.strip())


def has_supplied_answers(value):
    if non_empty_strings(value):
        return True
    if isinstance(value, dict):
        return any(has_supplied_answers(entry) for entry in value.values())
    if isinstance(value, list):
        return any(has_supplied_answers(entry) for entry in value)
    return False


def validate_exercise_scoring(exercise, label, report):
    """Checks the additive scoring contract without changing source shape."""
    scoring = exercise.get("scoring")
    items = exercise.get("items") if isinstance(exercise.get("items"), list) else []
    rows = exercise.get("rows") if isinstance(exercise.get("rows"), list) else []
    item_ids = [
        item.get("id")
        for item in items
        if isinstance(item, dict) and isinstance(item.get("id"), str)
    ]
    seen = set()
    for item_id in item_ids:
        if item_id in seen:
            report["errors"].append(f"{label}: duplicate item ID {item_id}")
        seen.add(item_id)

    supplied = (
        has_supplied_answers(exercise.get("answers"))
        or any(
            isinstance(item, dict)
            and (
                has_supplied_answers(item.get("answers"))
                or has_supplied_answers(item.get("blanks"))
                or has_supplied_answers(item.get("answer_orders"))
            )
            for item in items
        )
        or any(
            isinstance(row, dict) and has_supplied_answers(row.get("answers"))
            for row in rows
        )
    )

    status = exercise.get("answer_status")
    if status == "provided" and not supplied:
        report["errors"].append(
            f"{label}: answer_status is provided but no answers are supplied"
        )
    if status == "not_provided" and supplied:
        report["errors"].append(
            f"{label}: has answers but answer_status is not_provided"
        )
    if scoring is None:
        if supplied:
            report["errors"].append(
                f"{label}: answers are supplied without a scoring contract"
            )
        return
    if not isinstance(scoring, dict):
        report["errors"].append(f"{label}: scoring must be an object")
        return
    mode = scoring.get("mode")
    if mode not in SCORING_MODES:
        report["errors"].append(f"{label}: unknown scoring mode {mode!r}")
        return
    if "pinyin" in scoring and scoring.get("pinyin") not in {"strict", "toneless"}:
        report["errors"].append(f"{label}: scoring.pinyin must be strict or toneless")
    if exercise.get("answer_provenance") not in ANSWER_PROVENANCE:
        report["errors"].append(
            f"{label}: scoring requires answer_provenance "
            "(source, owner_authored, or derived)"
        )
    if mode in SCORABLE_MODES and not supplied:
        report["errors"].append(f"{label}: scorable exercise has no answers")
        return
    if mode in SCORABLE_MODES - {"table"} and not items:
        report["errors"].append(
            f"{label}: scorable exercise needs item records carrying answers"
        )
        return
    if mode in SCORABLE_MODES and exercise.get("exercise_type") in {
        "writing",
        "other",
    }:
        report["errors"].append(
            f"{label}: writing and other tasks cannot use a correctness score"
        )

    for item in items:
        if not isinstance(item, dict):
            continue
        item_label = f"{label}: item {item.get('id')}"
        answers = item.get("answers")
        if answers is not None and not (isinstance(answers, list) and all(
            isinstance(entry, str) and entry.strip() for entry in answers
        )):
            report["errors"].append(f"{item_label}: answers must be a string list")
        for field in ("blanks", "answer_orders"):
            value = item.get(field)
            if value and (
                not isinstance(value, list)
                or not all(non_empty_strings(entry) for entry in value)
            ):
                report["errors"].append(
                    f"{item_label}: {field} must be a list of accepted string lists"
                )
        if mode in {"exact_items", "matching", "transcript_match"} and not non_empty_strings(answers):
            report["errors"].append(f"{item_label}: no accepted answers")
        if mode == "multi_blank" and not (
            isinstance(item.get("blanks"), list) and item["blanks"]
        ):
            report["errors"].append(f"{item_label}: multi_blank item has no blanks")
        if mode == "ordering" and (
            not non_empty_strings(item.get("tokens"))
            or not item.get("answer_orders")
        ):
            report["errors"].append(
                f"{item_label}: ordering item needs tokens and answer_orders"
            )

    if mode == "table":
        if not rows:
            report["errors"].append(f"{label}: table scoring needs rows")
        for row in rows:
            if not isinstance(row, dict):
                continue
            cells = {
                key: value
                for key, value in row.items()
                if key not in {"answers", "id", "number", "index", "row", "label"}
            }
            blank_columns = [
                key for key, value in cells.items() if blank_cell(value)
            ]
            answers = row.get("answers")
            if answers is None:
                answers = {}
            elif not isinstance(answers, dict):
                report["errors"].append(
                    f"{label}: table row {row.get('number')} answers must be an object"
                )
                continue
            for column, value in answers.items():
                if not non_empty_strings(value):
                    report["errors"].append(
                        f"{label}: table row {row.get('number')} column {column}"
                        " needs accepted answers"
                    )
                elif column not in cells:
                    report["errors"].append(
                        f"{label}: table row {row.get('number')} answer column"
                        f" {column} is not a row cell"
                    )
                elif not blank_cell(cells[column]):
                    report["errors"].append(
                        f"{label}: table row {row.get('number')} answer column"
                        f" {column} targets a prefilled cell"
                    )
            for column in blank_columns:
                if column not in answers:
                    report["errors"].append(
                        f"{label}: table row {row.get('number')} column {column}"
                        " is blank but has no accepted answers"
                    )


PAGE_KEYS = ("pdf_page", "pdf_page_start", "pdf_page_end")


def check_page_bounds(value, limit, label, report):
    """Reports PDF pages beyond the book's physical page count.

    The schemas no longer cap pages at a constant; each book is bounded by its
    own source PDF, so a page past `physical_page_count` is an error.
    """
    if isinstance(value, dict):
        for key, entry in value.items():
            if key in PAGE_KEYS and isinstance(entry, int) and not isinstance(entry, bool):
                if not 1 <= entry <= limit:
                    report["errors"].append(
                        f"{label}: {key} {entry} is outside the book's pages 1..{limit}"
                    )
            else:
                check_page_bounds(entry, limit, label, report)
    elif isinstance(value, list):
        for entry in value:
            check_page_bounds(entry, limit, label, report)


def read_json(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def list_json(directory):
    if not os.path.isdir(directory):
        return []
    return sorted(name for name in os.listdir(directory) if name.endswith(".json"))


def validate_corpus(corpus_root):
    report = {
        "status": "pass",
        "errors": [],
        "warnings": [],
        "summary": {
            "total_files_checked": 0,
            "schemas_validated": 0,
            "books_count": 0,
            "lessons_count": 0,
            "appendices_count": 0,
            "total_vocabulary_items": 0,
            "total_grammar_points": 0,
            "total_sentences": 0,
            "verification_counts": {
                "human_verified": 0,
                "machine_checked": 0,
                "needs_review": 0,
                "unreviewed": 0
            }
        },
        "id_registry": {},
        "missing_assets_noted": []
    }

    # 1. Load schemas
    schemas_dir = os.path.join(corpus_root, "schemas")
    schemas = {}
    for s_name in ["manifest", "book", "lesson", "appendix", "common"]:
        schemas[s_name] = read_json(os.path.join(schemas_dir, f"{s_name}.schema.json"))
        report["summary"]["schemas_validated"] += 1

    # 2. Validate manifest.json
    manifest_data = read_json(os.path.join(corpus_root, "manifest.json"))
    report["summary"]["total_files_checked"] += 1
    try:
        jsonschema.validate(instance=manifest_data, schema=schemas["manifest"])
    except jsonschema.ValidationError as e:
        report["errors"].append(f"manifest.json validation error: {e.message}")

    # Track IDs across every book: record IDs are global.
    all_ids = set()

    def register_id(item_id, item_type, file_path, prefix=None):
        if not item_id:
            return
        if prefix and not item_id.startswith(prefix):
            report["errors"].append(
                f"{file_path}: {item_type} ID '{item_id}' must start with '{prefix}'"
            )
        if item_id in all_ids:
            report["errors"].append(f"Duplicate global ID detected: '{item_id}' in {file_path}")
        else:
            all_ids.add(item_id)
            report["id_registry"][item_id] = {"type": item_type, "file": file_path}

    book_refs = manifest_data.get("books", [])
    book_ids = [ref.get("id") for ref in book_refs]
    if len(set(book_ids)) != len(book_ids):
        report["errors"].append("manifest.json lists a book more than once")
    multi_book = len(book_refs) > 1
    report["summary"]["books_count"] = len(book_refs)

    for ref in book_refs:
        validate_book(corpus_root, ref, manifest_data, schemas, report, register_id, multi_book)

    # 6. Validate generated indexes
    gen_dir = os.path.join(corpus_root, "generated")
    for idx_name in ["vocabulary-index.json", "grammar-index.json", "sentence-index.json"]:
        idx_path = os.path.join(gen_dir, idx_name)
        if not os.path.exists(idx_path):
            report["errors"].append(f"Missing generated index: {idx_name}")
            continue
        idx_data = read_json(idx_path)
        report["summary"]["total_files_checked"] += 1

        # Verify references in index point to existing IDs
        for entry in idx_data.get("entries", []):
            e_id = entry.get("id")
            if e_id and e_id not in all_ids:
                report["errors"].append(f"{idx_name}: entry id '{e_id}' not found in canonical corpus")
            l_id = entry.get("lesson_id")
            if l_id and l_id not in all_ids:
                report["errors"].append(f"{idx_name}: referenced lesson_id '{l_id}' not found")
            b_id = entry.get("book_id")
            if b_id is None:
                report["errors"].append(f"{idx_name}: entry '{e_id}' has no book_id; rebuild the indexes")
            elif b_id not in book_ids:
                report["errors"].append(f"{idx_name}: entry '{e_id}' names unknown book '{b_id}'")
            elif l_id and not l_id.startswith(f"{b_id}-"):
                report["errors"].append(f"{idx_name}: entry '{e_id}' book_id '{b_id}' does not match lesson '{l_id}'")

    if report["errors"]:
        report["status"] = "fail"
    else:
        report["status"] = "pass"

    out_report_path = os.path.join(corpus_root, "reports/validation-report.json")
    os.makedirs(os.path.dirname(out_report_path), exist_ok=True)
    with open(out_report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(f"Validation complete: Status = {report['status']}. Errors: {len(report['errors'])}, Warnings: {len(report['warnings'])}")
    print(f"Report written to {out_report_path}")

    return report["status"] == "pass"


def validate_book(corpus_root, ref, manifest_data, schemas, report, register_id, multi_book):
    """Validates one manifest book, its lessons and its appendices."""
    book_path = ref["path"]
    book_dir = os.path.dirname(os.path.join(corpus_root, book_path))
    book_data = read_json(os.path.join(corpus_root, book_path))
    report["summary"]["total_files_checked"] += 1
    try:
        jsonschema.validate(instance=book_data, schema=schemas["book"])
    except jsonschema.ValidationError as e:
        report["errors"].append(f"{book_path} validation error: {e.message}")

    book_id = book_data["id"]
    # Single-book reports keep bare file names; several books qualify them.
    def label_for(name):
        return f"{book_id}/{name}" if multi_book else name

    if book_id != ref.get("id"):
        report["errors"].append(f"{book_path}: id '{book_id}' does not match manifest id '{ref.get('id')}'")
    if book_data.get("schema_version") != manifest_data.get("schema_version"):
        report["errors"].append(f"{book_path}: schema_version differs from manifest.json")
    if book_data.get("source_pdf", {}).get("physical_page_count") != book_data.get("physical_page_count"):
        report["errors"].append(f"{book_path}: source_pdf.physical_page_count differs from physical_page_count")
    page_limit = book_data["physical_page_count"]
    if ref.get("lesson_count") != len(book_data.get("lessons", [])):
        report["errors"].append(f"{book_path}: manifest lesson_count differs from lessons[]")

    register_id(book_id, "book", book_path)
    book_prefix = f"{book_id}-"

    # 4. Validate lessons
    lessons_dir = os.path.join(book_dir, "lessons")
    lesson_files = list_json(lessons_dir)
    report["summary"]["lessons_count"] += len(lesson_files)
    listed_lessons = {os.path.basename(item["file"]): item for item in book_data.get("lessons", [])}
    for l_file in lesson_files:
        if l_file not in listed_lessons:
            report["errors"].append(f"{label_for(l_file)}: lesson file is not listed in {book_path}")
    for l_file in listed_lessons:
        if l_file not in lesson_files:
            report["errors"].append(f"{label_for(l_file)}: listed in {book_path} but missing on disk")

    for l_file in lesson_files:
        l_label = label_for(l_file)
        lesson = read_json(os.path.join(lessons_dir, l_file))
        report["summary"]["total_files_checked"] += 1

        try:
            jsonschema.validate(instance=lesson, schema=schemas["lesson"])
        except jsonschema.ValidationError as e:
            report["errors"].append(f"{l_label} schema validation error: {e.message}")

        lesson_prefix = f"{lesson['id']}-"
        register_id(lesson["id"], "lesson", l_label, book_prefix)
        if lesson.get("book_id") != book_id:
            report["errors"].append(f"{l_label}: book_id '{lesson.get('book_id')}' is not '{book_id}'")
        if lesson["id"] != f"{book_id}-l{lesson['lesson_number']:02d}":
            report["errors"].append(f"{l_label}: id '{lesson['id']}' does not match book and lesson number")
        if lesson["source"].get("source_id") != f"{book_id}-pdf":
            report["errors"].append(f"{l_label}: source_id must be '{book_id}-pdf'")
        listed = listed_lessons.get(l_file)
        if listed:
            if listed.get("id") != lesson["id"] or listed.get("lesson_number") != lesson["lesson_number"]:
                report["errors"].append(f"{l_label}: identity differs from {book_path}")
            for key in ("pdf_page_start", "pdf_page_end", "printed_page_start", "printed_page_end"):
                if listed.get(key) != lesson["source"].get(key):
                    report["errors"].append(f"{l_label}: source.{key} differs from {book_path}")

        # Check source bounds against the book's own page count
        pdf_start = lesson["source"]["pdf_page_start"]
        pdf_end = lesson["source"]["pdf_page_end"]
        if not (1 <= pdf_start <= page_limit and 1 <= pdf_end <= page_limit and pdf_start <= pdf_end):
            report["errors"].append(
                f"{l_label}: Invalid PDF page range {pdf_start}..{pdf_end} for a {page_limit}-page book"
            )

        # Check sections
        prev_order = 0
        for sec in lesson.get("sections", []):
            register_id(sec["id"], "section", l_label, lesson_prefix)
            check_page_bounds(sec, page_limit, f"{l_label}: Section {sec['id']}", report)

            # Check ordering
            curr_order = sec.get("order", 0)
            if curr_order <= prev_order:
                report["errors"].append(f"{l_label}: Section {sec['id']} order {curr_order} not strictly ascending")
            prev_order = curr_order

            # Verification count
            v_status = sec.get("verification", {}).get("status", "unreviewed")
            report["summary"]["verification_counts"][v_status] = report["summary"]["verification_counts"].get(v_status, 0) + 1

            # Check section source
            sec_pdf = sec["source"]["pdf_page"]
            if not (pdf_start <= sec_pdf <= pdf_end):
                report["errors"].append(f"{l_label}: Section {sec['id']} page {sec_pdf} outside lesson bounds {pdf_start}..{pdf_end}")

            # Specific contents
            sec_type = sec["type"]
            content = sec.get("content", {})

            # Note missing audio
            audio = content.get("audio")
            if audio and not audio.get("available"):
                report["missing_assets_noted"].append({
                    "lesson": lesson["id"],
                    "section": sec["id"],
                    "type": "audio",
                    "track": audio.get("track_indicator")
                })

            if sec_type == "vocabulary":
                for entry in content.get("entries", []):
                    register_id(entry["id"], "vocabulary", l_label, lesson_prefix)
                    report["summary"]["total_vocabulary_items"] += 1
                    # Check NFC
                    for field in ["hanzi", "pinyin"]:
                        val = entry.get(field)
                        if val and val != unicodedata.normalize("NFC", val):
                            report["warnings"].append(f"{l_label}: entry {entry['id']} {field} not NFC normalized")

            elif sec_type == "text":
                for line in content.get("lines", []):
                    register_id(line["id"], "text_line", l_label, lesson_prefix)
                    report["summary"]["total_sentences"] += 1
                for q in content.get("comprehension_questions", []):
                    register_id(q["id"], "comprehension_question", l_label, lesson_prefix)

            elif sec_type == "grammar":
                for point in content.get("points", []):
                    register_id(point["id"], "grammar_point", l_label, lesson_prefix)
                    report["summary"]["total_grammar_points"] += 1
                    for ex in point.get("examples", []):
                        if ex.get("id"):
                            register_id(ex["id"], "grammar_example", l_label, lesson_prefix)
                            report["summary"]["total_sentences"] += 1

            elif sec_type == "exercise":
                for ex in content.get("exercises", []):
                    if ex.get("id"):
                        register_id(ex["id"], "exercise", l_label, lesson_prefix)
                    if ex.get("answer_status") == "not_provided" and ex.get("answer") is not None:
                        report["errors"].append(f"{l_label}: Exercise {ex.get('id')} has answer but status is not_provided")
                    validate_exercise_scoring(
                        ex,
                        f"{l_label}: Exercise {ex.get('id')}",
                        report,
                    )

            elif sec_type == "phonetics":
                for ex in content.get("exercises", []):
                    validate_exercise_scoring(
                        ex,
                        f"{l_label}: Exercise {ex.get('id')}",
                        report,
                    )

            elif sec_type == "other":
                for exp in content.get("expressions", []):
                    if exp.get("id"):
                        register_id(exp["id"], "expression", l_label, lesson_prefix)

    # 5. Validate appendices
    app_dir = os.path.join(book_dir, "appendices")
    app_files = list_json(app_dir)
    report["summary"]["appendices_count"] += len(app_files)
    listed_appendices = {os.path.basename(item["file"]): item for item in book_data.get("appendices", [])}
    for a_file in app_files:
        if a_file not in listed_appendices:
            report["errors"].append(f"{label_for(a_file)}: appendix file is not listed in {book_path}")
    for a_file in listed_appendices:
        if a_file not in app_files:
            report["errors"].append(f"{label_for(a_file)}: listed in {book_path} but missing on disk")

    for a_file in app_files:
        a_label = label_for(a_file)
        appendix = read_json(os.path.join(app_dir, a_file))
        report["summary"]["total_files_checked"] += 1

        try:
            jsonschema.validate(instance=appendix, schema=schemas["appendix"])
        except jsonschema.ValidationError as e:
            report["errors"].append(f"{a_label} schema validation error: {e.message}")

        if appendix.get("book_id") != book_id:
            report["errors"].append(f"{a_label}: book_id '{appendix.get('book_id')}' is not '{book_id}'")
        check_page_bounds(appendix.get("source", {}), page_limit, a_label, report)
        register_id(appendix["id"], "appendix", a_label, book_prefix)
        v_status = appendix.get("verification", {}).get("status", "unreviewed")
        report["summary"]["verification_counts"][v_status] = report["summary"]["verification_counts"].get(v_status, 0) + 1


if __name__ == "__main__":
    c_root = "chinese-corpus"
    if len(sys.argv) > 1:
        c_root = sys.argv[1]
    success = validate_corpus(c_root)
    sys.exit(0 if success else 1)
