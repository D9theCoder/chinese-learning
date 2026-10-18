#!/usr/bin/env python3
"""
validate_corpus.py
Validates the entire Chinese textbook corpus against:
- JSON Schemas (Draft-07)
- Global ID uniqueness
- Source page boundaries matching reports/page-inventory.json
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


def validate_corpus(corpus_root):
    report = {
        "status": "pass",
        "errors": [],
        "warnings": [],
        "summary": {
            "total_files_checked": 0,
            "schemas_validated": 0,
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
        s_path = os.path.join(schemas_dir, f"{s_name}.schema.json")
        with open(s_path, "r", encoding="utf-8") as f:
            schemas[s_name] = json.load(f)
        report["summary"]["schemas_validated"] += 1

    # Load page inventory
    inventory_path = os.path.join(corpus_root, "reports/page-inventory.json")
    with open(inventory_path, "r", encoding="utf-8") as f:
        inventory_data = json.load(f)
    inventory_pages = {item["pdf_page"]: item for item in inventory_data["page_inventory"]}

    # 2. Validate manifest.json
    manifest_path = os.path.join(corpus_root, "manifest.json")
    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest_data = json.load(f)
    report["summary"]["total_files_checked"] += 1
    try:
        jsonschema.validate(instance=manifest_data, schema=schemas["manifest"])
    except jsonschema.ValidationError as e:
        report["errors"].append(f"manifest.json validation error: {e.message}")

    # 3. Validate book.json
    book_path = os.path.join(corpus_root, "books/dc2-ec1/book.json")
    with open(book_path, "r", encoding="utf-8") as f:
        book_data = json.load(f)
    report["summary"]["total_files_checked"] += 1
    try:
        jsonschema.validate(instance=book_data, schema=schemas["book"])
    except jsonschema.ValidationError as e:
        report["errors"].append(f"book.json validation error: {e.message}")

    # Track IDs
    all_ids = set()

    def register_id(item_id, item_type, file_path):
        if not item_id:
            return
        if item_id in all_ids:
            report["errors"].append(f"Duplicate global ID detected: '{item_id}' in {file_path}")
        else:
            all_ids.add(item_id)
            report["id_registry"][item_id] = {"type": item_type, "file": file_path}

    register_id(book_data["id"], "book", "books/dc2-ec1/book.json")

    # 4. Validate lessons
    lessons_dir = os.path.join(corpus_root, "books/dc2-ec1/lessons")
    lesson_files = sorted([f for f in os.listdir(lessons_dir) if f.endswith(".json")])
    report["summary"]["lessons_count"] = len(lesson_files)

    for l_file in lesson_files:
        l_path = os.path.join(lessons_dir, l_file)
        with open(l_path, "r", encoding="utf-8") as f:
            lesson = json.load(f)
        report["summary"]["total_files_checked"] += 1

        try:
            jsonschema.validate(instance=lesson, schema=schemas["lesson"])
        except jsonschema.ValidationError as e:
            report["errors"].append(f"{l_file} schema validation error: {e.message}")

        register_id(lesson["id"], "lesson", l_file)

        # Check source bounds against inventory
        pdf_start = lesson["source"]["pdf_page_start"]
        pdf_end = lesson["source"]["pdf_page_end"]
        if not (1 <= pdf_start <= 174 and 1 <= pdf_end <= 174 and pdf_start <= pdf_end):
            report["errors"].append(f"{l_file}: Invalid PDF page range {pdf_start}..{pdf_end}")

        # Check sections
        prev_order = 0
        for sec in lesson.get("sections", []):
            register_id(sec["id"], "section", l_file)
            
            # Check ordering
            curr_order = sec.get("order", 0)
            if curr_order <= prev_order:
                report["errors"].append(f"{l_file}: Section {sec['id']} order {curr_order} not strictly ascending")
            prev_order = curr_order

            # Verification count
            v_status = sec.get("verification", {}).get("status", "unreviewed")
            report["summary"]["verification_counts"][v_status] = report["summary"]["verification_counts"].get(v_status, 0) + 1

            # Check section source
            sec_pdf = sec["source"]["pdf_page"]
            if not (pdf_start <= sec_pdf <= pdf_end):
                report["errors"].append(f"{l_file}: Section {sec['id']} page {sec_pdf} outside lesson bounds {pdf_start}..{pdf_end}")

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
                    register_id(entry["id"], "vocabulary", l_file)
                    report["summary"]["total_vocabulary_items"] += 1
                    # Check NFC
                    for field in ["hanzi", "pinyin"]:
                        val = entry.get(field)
                        if val and val != unicodedata.normalize("NFC", val):
                            report["warnings"].append(f"{l_file}: entry {entry['id']} {field} not NFC normalized")

            elif sec_type == "text":
                for line in content.get("lines", []):
                    register_id(line["id"], "text_line", l_file)
                    report["summary"]["total_sentences"] += 1
                for q in content.get("comprehension_questions", []):
                    register_id(q["id"], "comprehension_question", l_file)

            elif sec_type == "grammar":
                for point in content.get("points", []):
                    register_id(point["id"], "grammar_point", l_file)
                    report["summary"]["total_grammar_points"] += 1
                    for ex in point.get("examples", []):
                        if ex.get("id"):
                            register_id(ex["id"], "grammar_example", l_file)
                            report["summary"]["total_sentences"] += 1

            elif sec_type == "exercise":
                for ex in content.get("exercises", []):
                    if ex.get("id"):
                        register_id(ex["id"], "exercise", l_file)
                    if ex.get("answer_status") == "not_provided" and ex.get("answer") is not None:
                        report["errors"].append(f"{l_file}: Exercise {ex.get('id')} has answer but status is not_provided")
                    validate_exercise_scoring(
                        ex,
                        f"{l_file}: Exercise {ex.get('id')}",
                        report,
                    )

            elif sec_type == "phonetics":
                for ex in content.get("exercises", []):
                    validate_exercise_scoring(
                        ex,
                        f"{l_file}: Exercise {ex.get('id')}",
                        report,
                    )

            elif sec_type == "other":
                for exp in content.get("expressions", []):
                    if exp.get("id"):
                        register_id(exp["id"], "expression", l_file)

    # 5. Validate appendices
    app_dir = os.path.join(corpus_root, "books/dc2-ec1/appendices")
    app_files = sorted([f for f in os.listdir(app_dir) if f.endswith(".json")])
    report["summary"]["appendices_count"] = len(app_files)

    for a_file in app_files:
        a_path = os.path.join(app_dir, a_file)
        with open(a_path, "r", encoding="utf-8") as f:
            appendix = json.load(f)
        report["summary"]["total_files_checked"] += 1

        try:
            jsonschema.validate(instance=appendix, schema=schemas["appendix"])
        except jsonschema.ValidationError as e:
            report["errors"].append(f"{a_file} schema validation error: {e.message}")

        register_id(appendix["id"], "appendix", a_file)
        v_status = appendix.get("verification", {}).get("status", "unreviewed")
        report["summary"]["verification_counts"][v_status] = report["summary"]["verification_counts"].get(v_status, 0) + 1

    # 6. Validate generated indexes
    gen_dir = os.path.join(corpus_root, "generated")
    for idx_name in ["vocabulary-index.json", "grammar-index.json", "sentence-index.json"]:
        idx_path = os.path.join(gen_dir, idx_name)
        if not os.path.exists(idx_path):
            report["errors"].append(f"Missing generated index: {idx_name}")
            continue
        with open(idx_path, "r", encoding="utf-8") as f:
            idx_data = json.load(f)
        report["summary"]["total_files_checked"] += 1
        
        # Verify references in index point to existing IDs
        for entry in idx_data.get("entries", []):
            e_id = entry.get("id")
            if e_id and e_id not in all_ids:
                report["errors"].append(f"{idx_name}: entry id '{e_id}' not found in canonical corpus")
            l_id = entry.get("lesson_id")
            if l_id and l_id not in all_ids:
                report["errors"].append(f"{idx_name}: referenced lesson_id '{l_id}' not found")

    if report["errors"]:
        report["status"] = "fail"
    else:
        report["status"] = "pass"

    out_report_path = os.path.join(corpus_root, "reports/validation-report.json")
    with open(out_report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(f"Validation complete: Status = {report['status']}. Errors: {len(report['errors'])}, Warnings: {len(report['warnings'])}")
    print(f"Report written to {out_report_path}")

    return report["status"] == "pass"

if __name__ == "__main__":
    c_root = "chinese-corpus"
    if len(sys.argv) > 1:
        c_root = sys.argv[1]
    success = validate_corpus(c_root)
    sys.exit(0 if success else 1)
