#!/usr/bin/env python3
"""Create books/<book-id>/ skeletons from a plan file.

Writes book.json, an empty lessons/lNN.json envelope for each planned lesson and
a stub for each appendix. It never overwrites an existing book and never edits
manifest.json; it prints the manifest entry for you to add when the user agrees.

Plan format: see references/corpus-format.md, section "Scaffold plan".

    scaffold_book.py plan.json --pdf /abs/book.pdf [--root .] [--dry-run]
"""

import argparse
import datetime
import hashlib
import json
import os
import re
import subprocess
import sys

BOOK_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
MAX_LESSONS = 99  # ids and files use two digits: lNN


def fail(message):
    raise SystemExit(f"error: {message}")


def sha256_of(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def pdf_pages(path):
    try:
        out = subprocess.run(["pdfinfo", path], capture_output=True, text=True, check=False).stdout
        match = re.search(r"^Pages:\s+(\d+)", out, re.M)
        if match:
            return int(match.group(1))
    except FileNotFoundError:
        pass
    with open(path, "rb") as handle:
        counts = [int(m) for m in re.findall(rb"/Count\s+(\d+)", handle.read())]
    if not counts:
        fail("could not read the PDF page count (install poppler-utils)")
    return max(counts)


def has_text_layer(path):
    try:
        out = subprocess.run(
            ["pdftotext", "-l", "12", path, "-"], capture_output=True, text=True, check=False
        ).stdout
        return len(out.strip()) > 200
    except FileNotFoundError:
        return None


def title_object(raw, label):
    if not isinstance(raw, dict) or not raw.get("zh"):
        fail(f"{label} needs a title object with at least a non-empty zh")
    title = {"zh": raw["zh"], "en": raw.get("en") or ""}
    if raw.get("pinyin"):
        title["pinyin"] = raw["pinyin"]
    return title


def printed(pdf_page, offset):
    return pdf_page - offset


def load_plan(path):
    with open(path, "r", encoding="utf-8") as handle:
        plan = json.load(handle)
    book_id = plan.get("book_id", "")
    if not BOOK_ID.match(book_id):
        fail("book_id must be lowercase letters, digits and hyphens")
    for key in ("title", "edition", "course_name", "pdf_offset", "front_matter_pages", "lessons"):
        if key not in plan:
            fail(f"plan is missing {key}")
    if not isinstance(plan["lessons"], list) or not plan["lessons"]:
        fail("plan.lessons must list at least one lesson")
    return plan


def build_lessons(plan, pages):
    offset = plan["pdf_offset"]
    seen, previous_end, lessons = set(), 0, []
    for entry in sorted(plan["lessons"], key=lambda item: item["number"]):
        number = entry["number"]
        if not 1 <= number <= MAX_LESSONS:
            fail(f"lesson number {number} is outside 1-{MAX_LESSONS} (two-digit lNN ids)")
        if number in seen:
            fail(f"lesson {number} is listed twice")
        seen.add(number)
        start, end = entry["pdf_start"], entry["pdf_end"]
        if not 1 <= start <= end <= pages:
            fail(f"lesson {number}: pages {start}-{end} are outside the PDF (1-{pages})")
        if start <= previous_end:
            fail(f"lesson {number}: pages overlap the previous lesson")
        previous_end = end
        lessons.append(
            {
                "number": number,
                "title": title_object(entry.get("title"), f"lesson {number}"),
                "pdf_start": start,
                "pdf_end": end,
                "printed_start": entry.get("printed_start", printed(start, offset)),
                "printed_end": entry.get("printed_end", printed(end, offset)),
            }
        )
    return lessons


def main():
    parser = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    parser.add_argument("plan")
    parser.add_argument("--pdf", required=True, help="absolute path of the source PDF")
    parser.add_argument("--root", default=".", help="repository root")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    root = os.path.abspath(args.root)
    if not (os.path.isfile(os.path.join(root, "manifest.json")) and os.path.isdir(os.path.join(root, "schemas"))):
        fail(f"{root} is not the corpus repository root")
    if not os.path.isfile(args.pdf):
        fail(f"PDF not found: {args.pdf}")

    plan = load_plan(args.plan)
    book_id = plan["book_id"]
    book_dir = os.path.join(root, "books", book_id)
    if os.path.exists(book_dir):
        fail(f"books/{book_id} already exists; add or fix lessons by hand instead of scaffolding")

    pages = pdf_pages(args.pdf)
    offset = plan["pdf_offset"]
    lessons = build_lessons(plan, pages)
    today = datetime.date.today().isoformat()
    source_id = f"{book_id}-pdf"

    first_pdf = lessons[0]["pdf_start"]
    last_pdf = max(
        [lesson["pdf_end"] for lesson in lessons]
        + [item["pdf_end"] for item in plan.get("appendices", [])]
    )
    appendices = []
    for item in plan.get("appendices", []):
        slug = item.get("slug", "")
        if not SLUG.match(slug):
            fail(f"appendix slug {slug!r} must be lowercase letters, digits and hyphens")
        if not 1 <= item["pdf_start"] <= item["pdf_end"] <= pages:
            fail(f"appendix {slug}: pages are outside the PDF")
        appendices.append({**item, "slug": slug})

    layer = has_text_layer(args.pdf)
    source_pdf = {
        "filename": os.path.basename(args.pdf),
        "physical_page_count": pages,
        "sha256": sha256_of(args.pdf),
    }
    if layer is not None:
        source_pdf["has_embedded_text_layer"] = layer

    copyright_plan = plan.get("copyright", {})
    book = {
        "schema_version": "1.0.0",
        "id": book_id,
        "title": title_object(plan["title"], "title"),
        "edition": plan["edition"],
        "course_name": plan["course_name"],
        "source_pdf": source_pdf,
        "physical_page_count": pages,
        "languages": plan.get("languages", ["zh-Hans", "en"]),
        "printed_page_mapping": {
            "formula": f"printed_page = pdf_page - {offset}",
            "first_printed_page_pdf": first_pdf,
            "last_printed_page_pdf": last_pdf,
            "front_matter_pages": plan["front_matter_pages"],
        },
        "coverage_status": {
            "total_planned_lessons_in_toc": plan.get("planned_lessons_in_toc", len(lessons)),
            "present_lessons_count": len(lessons),
            "present_lesson_ids": [f"{book_id}-l{lesson['number']:02d}" for lesson in lessons],
            "notes": plan.get("coverage_notes", "Scaffolded; lesson content not yet transcribed."),
        },
        "lessons": [
            {
                "lesson_number": lesson["number"],
                "id": f"{book_id}-l{lesson['number']:02d}",
                "file": f"lessons/l{lesson['number']:02d}.json",
                "title": lesson["title"],
                "pdf_page_start": lesson["pdf_start"],
                "pdf_page_end": lesson["pdf_end"],
                "printed_page_start": lesson["printed_start"],
                "printed_page_end": lesson["printed_end"],
            }
            for lesson in lessons
        ],
        "appendices": [
            {
                "id": f"{book_id}-app-{item['slug']}",
                "file": f"appendices/{item['slug']}.json",
                "title": item["title"]["zh"] + (" " + item["title"]["en"] if item["title"].get("en") else ""),
                "pdf_page_start": item["pdf_start"],
                "pdf_page_end": item["pdf_end"],
                "printed_page_start": printed(item["pdf_start"], offset),
                "printed_page_end": printed(item["pdf_end"], offset),
                "completeness": item.get("completeness", "partial"),
            }
            for item in appendices
        ],
        "copyright_licensing": {
            "status": copyright_plan.get("status", "unverified"),
            "notice": copyright_plan.get(
                "notice", "Rights holder and licence not yet confirmed by the owner."
            ),
            "commercial_use_permitted": bool(copyright_plan.get("commercial_use_permitted", False)),
            "distribution_policy": copyright_plan.get(
                "distribution_policy", "Private use only until the owner confirms publishing rights."
            ),
        },
    }

    files = {os.path.join("books", book_id, "book.json"): book}
    for lesson in lessons:
        number = lesson["number"]
        files[os.path.join("books", book_id, "lessons", f"l{number:02d}.json")] = {
            "schema_version": "1.0.0",
            "id": f"{book_id}-l{number:02d}",
            "book_id": book_id,
            "lesson_number": number,
            "title": lesson["title"],
            "source": {
                "source_id": source_id,
                "pdf_page_start": lesson["pdf_start"],
                "pdf_page_end": lesson["pdf_end"],
                "printed_page_start": lesson["printed_start"],
                "printed_page_end": lesson["printed_end"],
            },
            "extraction": {
                "status": "in_progress",
                "method": "ai_transcription_from_rendered_pages",
                "extracted_date": today,
            },
            "sections": [],
        }
    for item in appendices:
        files[os.path.join("books", book_id, "appendices", f"{item['slug']}.json")] = {
            "schema_version": "1.0.0",
            "id": f"{book_id}-app-{item['slug']}",
            "book_id": book_id,
            "appendix_type": item.get("appendix_type", "other"),
            "title": title_object(item["title"], f"appendix {item['slug']}"),
            "source": {
                "source_id": source_id,
                "pdf_page_start": item["pdf_start"],
                "pdf_page_end": item["pdf_end"],
                "printed_page_start": printed(item["pdf_start"], offset),
                "printed_page_end": printed(item["pdf_end"], offset),
            },
            "completeness": item.get("completeness", "partial"),
            "verification": {
                "status": "unreviewed",
                "source_origin": "textbook",
                "issues": ["Scaffolded; content not yet transcribed."],
            },
            "content": {},
        }

    for relative in files:
        print(("would write " if args.dry_run else "write       ") + relative)
    if not args.dry_run:
        for relative, data in files.items():
            target = os.path.join(root, relative)
            os.makedirs(os.path.dirname(target), exist_ok=True)
            with open(target, "w", encoding="utf-8") as handle:
                json.dump(data, handle, ensure_ascii=False, indent=2)
                handle.write("\n")

    coverage = "Lessons " + ", ".join(str(lesson["number"]) for lesson in lessons)
    entry = {
        "id": book_id,
        "title": book["title"]["en"] or book["title"]["zh"],
        "path": f"books/{book_id}/book.json",
        "lesson_count": len(lessons),
        "coverage": coverage,
    }
    print("\nmanifest.json books[] entry (add it only when the user agrees to expose the book):")
    print(json.dumps(entry, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    sys.exit(main())
