"""Lists every English source string passed to t(...) or <T> so a locale
catalog (lib/i18n/messages.<lang>.json) can be checked for completeness."""
import json, re, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
keys = set()
literal = r'"((?:[^"\\\n]|\\.)*)"'
for path in [*root.glob("components/**/*.tsx"), *root.glob("app/**/*.tsx"), *root.glob("lib/**/*.ts*")]:
    text = path.read_text()
    for m in re.finditer(r'\bt\(\s*' + literal, text):
        keys.add(m.group(1))
    # ternaries inside t(...): t(cond ? "a" : "b", ...)
    for m in re.finditer(r'\bt\(\s*[^"()]{1,80}\?\s*' + literal + r'\s*:\s*' + literal, text):
        keys.update(m.groups())
    for m in re.finditer(r'<T[^>]*>([^<{]+)</T>', text):
        keys.add(" ".join(m.group(1).split()))
# Data-driven labels translated at render time.
extra = Path(__file__).resolve().parent / "i18n-extra-keys.json"
if extra.exists():
    keys.update(json.loads(extra.read_text()))
print(json.dumps(sorted(keys), ensure_ascii=False, indent=2))
