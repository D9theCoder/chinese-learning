"""Validate app curation and derive source locators without changing the corpus."""

import argparse
import hashlib
import json
import re
import unicodedata
from pathlib import Path

import jsonschema


def digest(data):
    return hashlib.sha256(data).hexdigest()


def confined(root, name):
    path = (root / name).resolve(strict=True)
    if not path.is_relative_to(root):
        raise ValueError("A source path escapes its corpus root")
    return path


def source_revision(root, manifest):
    files = ["manifest.json", *manifest["schemas"].values(),
             *manifest["generated_indexes"].values()]
    for reference in manifest["books"]:
        book_path = reference["path"]
        book = json.loads(confined(root, book_path).read_bytes())
        files.append(book_path)
        files.extend(str(Path(book_path).parent / item["file"])
                     for item in book["lessons"] + book["appendices"])
    revision = hashlib.sha256()
    for name in sorted(files):
        revision.update(name.encode() + b"\0")
        revision.update(confined(root, name).read_bytes() + b"\0")
    return revision.hexdigest()


def walk(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from walk(child)
    elif isinstance(value, list):
        for child in value:
            yield from walk(child)


def build(root, app_root):
    manifest = json.loads(confined(root, "manifest.json").read_bytes())
    schema_path = app_root / "lib/express/curation/schema.json"
    schema = json.loads(schema_path.read_bytes())
    metadata = {}
    for name in ["courses", "grammar", "topics"]:
        value = json.loads((schema_path.parent / f"{name}.json").read_bytes())
        jsonschema.validate(value, {**schema, "$ref": f"#/$defs/{name}"})
        metadata[name] = value
    books, locators, source = [], [], {}
    for reference in manifest["books"]:
        book = json.loads(confined(root, reference["path"]).read_bytes())
        if book["id"] != reference["id"]:
            raise ValueError("Book identity mismatch")
        chapters = []
        for chapter in sorted(book["lessons"], key=lambda item: item["lesson_number"]):
            path = Path(reference["path"]).parent / chapter["file"]
            lesson = json.loads(confined(root, path).read_bytes())
            if (lesson["id"] != chapter["id"] or lesson["book_id"] != book["id"]
                    or lesson["lesson_number"] != chapter["lesson_number"]):
                raise ValueError("Lesson identity mismatch")
            word_count = 0
            for section_order, section in enumerate(lesson["sections"]):
                for item_order, item in enumerate(walk(section["content"])):
                    if not isinstance(item.get("id"), str):
                        continue
                    kind = ("word" if section["type"] == "vocabulary" and "hanzi" in item
                            else "grammar" if "topic_zh" in item
                            else "sentence" if "hanzi" in item else None)
                    if kind is None:
                        continue
                    key = (book["id"], item["id"])
                    if key in source:
                        raise ValueError("Duplicate canonical ID")
                    source[key] = item
                    locators.append({"bookId": book["id"], "lessonId": lesson["id"],
                                     "lessonNumber": lesson["lesson_number"],
                                     "sectionId": section["id"], "sectionOrder": section_order,
                                     "itemId": item["id"], "kind": kind, "order": item_order})
                    word_count += kind == "word"
            chapters.append({"lessonNumber": lesson["lesson_number"],
                             "lessonId": lesson["id"], "wordCount": word_count})
        books.append({"id": book["id"], "chapters": chapters})
    kinds = {(item["bookId"], item["itemId"]): item["kind"] for item in locators}
    assigned = set()
    for assignment in metadata["grammar"]:
        key = (assignment["bookId"], assignment["pointId"])
        if kinds.get(key) != "grammar" or key in assigned:
            raise ValueError("Invalid or duplicate grammar assignment")
        assigned.add(key)
    courses = {course["id"]: course for course in metadata["courses"]}
    if len(courses) != len(metadata["courses"]):
        raise ValueError("Duplicate course ID")
    mounted = {book["id"] for book in books}
    for course in courses.values():
        if not set(course["bookIds"]).issubset(mounted):
            raise ValueError("Course references an unmounted book")
    topic_ids = set()
    for topic in metadata["topics"]:
        course = courses.get(topic["courseId"])
        key = (topic["courseId"], topic["id"])
        if not course or key in topic_ids:
            raise ValueError("Invalid or duplicate topic")
        topic_ids.add(key)
        if topic["status"] == "published" and course["status"] != "published":
            raise ValueError("An upcoming course cannot publish material")
        if topic["id"] == "essentials" and topic["status"] == "published" and topic.get("targetCount") != 40:
            raise ValueError("Published essentials must declare their 40-sentence target")
        seen, utterances = set(), set()
        for entry in topic["entries"]:
            entry_key = (entry["bookId"], entry["itemId"])
            if entry_key not in source or entry_key in seen:
                raise ValueError("Unresolved or duplicate topic entry")
            if entry["bookId"] not in course["bookIds"]:
                raise ValueError("Topic escapes its course coverage")
            seen.add(entry_key)
            for context_id in entry.get("contextIds", []):
                if (entry["bookId"], context_id) not in source:
                    raise ValueError("Unresolved context")
            if topic.get("targetCount") == 40:
                item = source[entry_key]
                if kinds[entry_key] != "sentence" or not item.get("pinyin"):
                    raise ValueError("Essentials require source sentences with printed pinyin")
                normalized = re.sub(r"[\W_]+", "", unicodedata.normalize("NFKC", item["hanzi"]))
                if normalized in utterances:
                    raise ValueError("Duplicate essential utterance")
                utterances.add(normalized)
        if topic["status"] == "published" and topic.get("targetCount") == 40 and len(utterances) != 40:
            raise ValueError("Published essentials require exactly 40 distinct utterances")
        if topic["status"] == "published" and not seen:
            raise ValueError("Published topics cannot be empty")
    app_files = [schema_path, *sorted(path for path in schema_path.parent.glob("*.json") if path.name != "id.json"),
                 app_root / "scripts/build_express_catalog.py",
                 app_root / "lib/learning/translations.ts",
                 *sorted((app_root / "lib/learning/translations").glob("*.ts"))]
    app_inputs = {str(path.relative_to(app_root)): digest(path.read_bytes())
                  for path in sorted(set(app_files))}
    catalog = {"version": 1, "corpus_revision": source_revision(root, manifest),
               "app_inputs": app_inputs, "books": books, "records": locators,
               **metadata, "coverage": {
                   "words": sum(item["kind"] == "word" for item in locators),
                   "grammar": sum(item["kind"] == "grammar" for item in locators),
                   "unclassified": sum(item["kind"] == "grammar" for item in locators) - len(assigned)}}
    catalog["express_revision"] = digest(json.dumps(catalog, ensure_ascii=False, sort_keys=True,
                                                    separators=(",", ":")).encode())
    return catalog


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--corpus-root", type=Path, default=Path.cwd())
    parser.add_argument("--app-root", type=Path, default=Path(__file__).resolve().parent.parent)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    catalog = build(args.corpus_root.resolve(), args.app_root.resolve())
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(catalog["coverage"]))


if __name__ == "__main__":
    main()
