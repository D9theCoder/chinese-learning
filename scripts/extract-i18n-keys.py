"""Lists every English source string passed to t(...) or <T> so a locale
catalog (lib/i18n/messages.<lang>.json) can be checked for completeness."""
import json, re, subprocess, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
keys = set()
literal = r'"((?:[^"\\\n]|\\.)*)"'
for path in [*root.glob("components/**/*.ts*"), *root.glob("app/**/*.tsx"), *root.glob("lib/**/*.ts*")]:
    text = path.read_text()
    for m in re.finditer(r'\b(?:t|tStable)\(\s*' + literal, text):
        keys.add(m.group(1))
    # ternaries inside t(...): t(cond ? "a" : "b", ...)
    for m in re.finditer(r'\b(?:t|tStable)\(\s*[^"()]{1,80}\?\s*' + literal + r'\s*:\s*' + literal, text):
        keys.update(m.groups())
    for m in re.finditer(r"(?<!\w)<T(?:\s(?:=>|[^>])*)?>((?:(?!<T[ >]).){0,600}?)</T>", text, re.S):
        body = m.group(1).strip()
        if body.startswith("{"):
            keys.update(re.findall(literal, body))
        else:
            keys.add(" ".join(body.split()))
# Label tables rendered through t() at the call site.
labels = root / "lib" / "quiz" / "labels.ts"
for m in re.finditer(r':\s*' + literal, labels.read_text()):
    keys.add(m.group(1))
# Literals translated at render time (table labels, ternaries, setter messages).
scan = subprocess.run(["node", str(root / "scripts" / "scan-ui-literals.mjs"), "components", "lib"], cwd=root, capture_output=True, text=True, check=True)
keys.update(json.loads(scan.stdout))
# Data-driven labels translated at render time.
extra = Path(__file__).resolve().parent / "i18n-extra-keys.json"
if extra.exists():
    keys.update(json.loads(extra.read_text()))
print(json.dumps(sorted(keys), ensure_ascii=False, indent=2))
