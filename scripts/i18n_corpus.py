"""Indonesian translation packs: extract English strings, merge translated packs.

`extract OUT_DIR` writes one source pack per lesson (plus appendix and Express)
for translators. `merge IN_DIR` validates translated packs against the source
packs and writes the app's Indonesian data files. `check` verifies that the
committed Indonesian data covers every English string.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOOK = ROOT / "books" / "dc2-ec1"
ID_CORPUS = BOOK / "i18n" / "id"
ID_AIDS = ROOT / "lib" / "learning" / "translations" / "id"
ID_QUIZ = ROOT / "lib" / "quiz" / "bank" / "id"
ID_EXPRESS = ROOT / "lib" / "express" / "curation" / "id.json"

# Leaf keys that hold English prose in the source corpus.
EXACT_KEYS = {
    "en", "english", "translation", "example_meaning", "note", "base_tone",
    "example_characters", "examples", "table_columns", "options", "words",
}
SKIP_PARENTS = {"source", "extraction", "verification"}
LATIN = re.compile(r"[A-Za-z]{3,}")
LESSONS = [f"l{n:02d}" for n in range(1, 16)]


def translatable_key(key: str) -> bool:
    return key in EXACT_KEYS or key.endswith("_en")


def corpus_strings(node, pointer="", out=None, parent=""):
    out = {} if out is None else out
    if isinstance(node, dict):
        for key, value in node.items():
            if key in SKIP_PARENTS:
                continue
            corpus_strings(value, f"{pointer}/{key}", out, key)
    elif isinstance(node, list):
        for index, value in enumerate(node):
            corpus_strings(value, f"{pointer}/{index}", out, parent)
    elif isinstance(node, str) and translatable_key(parent) and LATIN.search(node):
        out[pointer] = node
    return out


def context_at(root, pointer: str) -> str:
    """Hanzi nearby a string, so translators see what it describes."""
    node = root
    parts = pointer.strip("/").split("/")
    for part in parts[:-1]:
        node = node[int(part)] if isinstance(node, list) else node[part]
    holder = node
    for _ in range(3):
        if isinstance(holder, dict):
            for key in ("hanzi", "zh", "topic_zh", "question_zh", "prompt_zh", "explanation_zh", "text_zh"):
                if isinstance(holder.get(key), str):
                    return holder[key][:120]
        break
    return ""


def read_aids(path: Path) -> dict:
    aids = {}
    for line in path.read_text(encoding="utf8").splitlines():
        match = re.match(r'^  ("(?:[^"\\]|\\.)*"): ("(?:[^"\\]|\\.)*"),?$', line)
        if match:
            aids[json.loads(match.group(1))] = json.loads(match.group(2))
    return aids


def quiz_strings(bank: dict) -> dict:
    out = {}
    for q in bank["multiple_choice"]:
        out[f"{q['id']}/prompt"] = q["prompt"]
        if q.get("explanation"):
            out[f"{q['id']}/explanation"] = q["explanation"]
        if q["choice_lang"] == "en":
            for i, choice in enumerate(q["choices"]):
                out[f"{q['id']}/choices/{i}"] = choice
    for q in bank["fill_blank"]:
        if q.get("translation"):
            out[f"{q['id']}/translation"] = q["translation"]
    return out


def express_strings() -> dict:
    out = {}
    base = ROOT / "lib" / "express" / "curation"
    for course in json.loads((base / "courses.json").read_text("utf8")):
        out[f"course/{course['id']}/title"] = course["title"]
        out[f"course/{course['id']}/coverage"] = course["coverage"]
    for topic in json.loads((base / "topics.json").read_text("utf8")):
        out[f"topic/{topic['id']}/title"] = topic["title"]
        out[f"topic/{topic['id']}/description"] = topic["description"]
        for entry in topic["entries"]:
            out[f"topic/{topic['id']}/{entry['itemId']}"] = entry["rationale"]
    for point in json.loads((base / "grammar.json").read_text("utf8")):
        out[f"grammar/{point['pointId']}"] = point["rationale"]
    return out


def source_pack(name: str) -> dict:
    if name == "express":
        return {"express": express_strings()}
    if name == "appendix":
        path = BOOK / "appendices" / "language-points-01-partial.json"
        data = json.loads(path.read_text("utf8"))
        return {"corpus": corpus_strings(data)}
    lesson = json.loads((BOOK / "lessons" / f"{name}.json").read_text("utf8"))
    corpus = corpus_strings(lesson)
    pack = {
        "corpus": corpus,
        "context": {p: context_at(lesson, p) for p in corpus if context_at(lesson, p)},
        "aids": read_aids(ROOT / "lib" / "learning" / "translations" / f"{name}.ts"),
        "quiz": quiz_strings(json.loads((ROOT / "lib" / "quiz" / "bank" / f"{name}.json").read_text("utf8"))),
    }
    return pack


PACKS = LESSONS + ["appendix", "express"]
SECTIONS = ("corpus", "aids", "quiz", "express")


def corpus_file(name: str) -> str:
    return "language-points-01-partial" if name == "appendix" else name


def extract(out_dir: Path):
    out_dir.mkdir(parents=True, exist_ok=True)
    for name in PACKS:
        pack = source_pack(name)
        (out_dir / f"{name}.src.json").write_text(json.dumps(pack, ensure_ascii=False, indent=1), "utf8")
        print(name, {k: len(v) for k, v in pack.items()})


def pack_problems(name: str, src: dict, done: dict) -> list:
    problems = []
    for section in SECTIONS:
        if section not in src:
            continue
        want, got = src[section], done.get(section, {})
        for key in want:
            if key not in got or not isinstance(got[key], str) or not got[key].strip():
                problems.append(f"{name}:{section}: missing {key}")
        for key in got:
            if key not in want:
                problems.append(f"{name}:{section}: unexpected {key}")
        for key, text in got.items():
            if key not in want or not isinstance(text, str):
                continue
            source = want[key]
            if re.search(r"\p{Han}" if False else r"[一-鿿]", source) and not all(
                ch in text for ch in re.findall(r"[一-鿿]", source)
            ):
                problems.append(f"{name}:{section}: Chinese text changed in {key}")
            if sorted(re.findall(r"\{\w+\}", source)) != sorted(re.findall(r"\{\w+\}", text)):
                problems.append(f"{name}:{section}: placeholder mismatch in {key}")
    return problems


def merge(in_dir: Path):
    problems = []
    for name in PACKS:
        src = source_pack(name)
        path = in_dir / f"{name}.id.json"
        if not path.exists():
            problems.append(f"{name}: no translated pack")
            continue
        done = json.loads(path.read_text("utf8"))
        problems += pack_problems(name, src, done)
        if problems and problems[-1].startswith(name):
            pass
    if problems:
        print("\n".join(problems[:80]))
        print(f"{len(problems)} problems")
        sys.exit(1)
    ID_CORPUS.mkdir(parents=True, exist_ok=True)
    ID_AIDS.mkdir(parents=True, exist_ok=True)
    ID_QUIZ.mkdir(parents=True, exist_ok=True)
    for name in PACKS:
        done = json.loads((in_dir / f"{name}.id.json").read_text("utf8"))
        if name == "express":
            ID_EXPRESS.write_text(json.dumps(done["express"], ensure_ascii=False, indent=1, sort_keys=True) + "\n", "utf8")
            continue
        (ID_CORPUS / f"{corpus_file(name)}.json").write_text(
            json.dumps({"strings": dict(sorted(done["corpus"].items()))}, ensure_ascii=False, indent=1) + "\n", "utf8")
        if name == "appendix":
            continue
        lines = ["/** App-authored Indonesian learning aids; not validated textbook translations. */",
                 "const translations: Record<string, string> = {"]
        lines += [f"  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}," for k, v in done["aids"].items()]
        lines += ["};", "", "export default translations;", ""]
        (ID_AIDS / f"{name}.ts").write_text("\n".join(lines), "utf8")
        (ID_QUIZ / f"{name}.json").write_text(json.dumps(done["quiz"], ensure_ascii=False, indent=1) + "\n", "utf8")
    print("merged", len(PACKS), "packs")


def check():
    problems = []
    for name in PACKS:
        src = source_pack(name)
        done = {}
        if name == "express":
            if ID_EXPRESS.exists():
                done["express"] = json.loads(ID_EXPRESS.read_text("utf8"))
        else:
            corpus = ID_CORPUS / f"{corpus_file(name)}.json"
            if corpus.exists():
                done["corpus"] = json.loads(corpus.read_text("utf8"))["strings"]
            if name != "appendix":
                aids = ID_AIDS / f"{name}.ts"
                if aids.exists():
                    done["aids"] = read_aids(aids)
                quiz = ID_QUIZ / f"{name}.json"
                if quiz.exists():
                    done["quiz"] = json.loads(quiz.read_text("utf8"))
        problems += pack_problems(name, src, done)
    if problems:
        print("\n".join(problems[:40]))
        print(f"{len(problems)} Indonesian coverage problems")
        sys.exit(1)
    print("Indonesian corpus covers every English string")


if __name__ == "__main__":
    command = sys.argv[1] if len(sys.argv) > 1 else "check"
    if command == "extract":
        extract(Path(sys.argv[2]))
    elif command == "verify":
        name, directory = sys.argv[2], Path(sys.argv[3])
        found = pack_problems(name, json.loads((directory / f"{name}.src.json").read_text("utf8")),
                              json.loads((directory / f"{name}.id.json").read_text("utf8")))
        print("\n".join(found[:40]) or "OK")
        sys.exit(1 if found else 0)
    elif command == "merge":
        merge(Path(sys.argv[2]))
    else:
        check()
