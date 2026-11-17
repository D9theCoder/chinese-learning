"""Validate app curation and derive source locators without changing the corpus."""

import argparse
import hashlib
import json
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
    for name in ["grammar"]:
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
    planets_path = app_root / "lib/express/world/planets.json"
    planets = json.loads(planets_path.read_bytes())
    jsonschema.validate(planets, json.loads((app_root / "schemas/express-planets.schema.json").read_bytes()))
    if len({planet["id"] for planet in planets["planets"]}) != len(planets["planets"]):
        raise ValueError("Duplicate planet ID")
    mounted = {book["id"] for book in books}
    for planet in planets["planets"]:
        if not set(planet["bookIds"]).issubset(mounted):
            raise ValueError("Planet references an unmounted book")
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
