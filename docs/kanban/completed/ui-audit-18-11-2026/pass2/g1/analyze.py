import json
from collections import defaultdict

with open('/home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/sweep.json') as f:
    sweep = json.load(f)

with open('/home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/states-measurements.json') as f:
    states = json.load(f)

print("=== SWEEP: OVERFLOW X > 0 ===")
for e in sweep:
    if e.get('overflowX', 0) > 0:
        print(f"  {e['sk']} {e['theme']} {e['route']}: overflowX={e['overflowX']}")

print("\n=== SWEEP: SMALL TOUCH TARGETS (<44px) SUMMARY ===")
small_by_key = defaultdict(list)
for e in sweep:
    for s in e.get('small', []):
        key = (e['sk'], s['tag'], s['name'], s['w'], s['h'])
        small_by_key[key].append(e['route'])

for (sk, tag, name, w, h), routes in sorted(small_by_key.items()):
    sample_routes = ", ".join(sorted(set(routes))[:5])
    more = f" (+{len(set(routes))-5} more)" if len(set(routes)) > 5 else ""
    print(f"  [{sk}] {tag} {w}x{h}px '{name}' -> {sample_routes}{more}")

print("\n=== STATES: OVERFLOW X > 0 ===")
for e in states:
    if e.get('overflowX', 0) > 0:
        print(f"  {e['label']}: overflowX={e['overflowX']}")

print("\n=== STATES: SMALL TARGETS (<44px) ===")
seen_s = set()
for e in states:
    for s in e.get('small', []):
        key = (e['label'].split('-')[0], s['tag'], s['name'], s['w'], s['h'], s['cls'][:30])
        if key not in seen_s:
            seen_s.add(key)
            print(f"  [{e['label']}] {s['tag']} {w if False else s['w']}x{s['h']}px '{s['name']}' cls='{s['cls']}'")

print("\n=== STATES: SHEETS & POPOVERS & SELECTS ===")
for e in states:
    for sh in e.get('sheets', []):
        print(f"  [{e['label']}] slot={sh['slot']} {sh['w']}x{sh['h']} top={sh['top']} bottom={sh['bottom']} r={sh['radius']} overY={sh['overflowY']} scrollH={sh['scrollH']} clientH={sh['clientH']}")

print("\n=== STATES: CHOICES & RESULT BANDS & SEGMENTED ===")
for e in states:
    for ch in e.get('choices', [])[:3]:
        print(f"  [{e['label']}] CHOICE state='{ch['state']}' {ch['w']}x{ch['h']} r={ch['radius']} bg={ch['bg']} color={ch['color']} bt={ch['bt']} bb={ch['bb']}")
    for rb in e.get('resultBands', []):
        print(f"  [{e['label']}] RESULT-BAND state='{rb['state']}' {rb['w']}x{rb['h']} top={rb['top']} bottom={rb['bottom']} r={rb['radius']} bg={rb['bg']} bt={rb['bt']} bb={rb['bb']}")
    for sg in e.get('segmented', []):
        print(f"  [{e['label']}] SEG state='{sg['state']}' {sg['w']}x{sg['h']} r={sg['radius']} bg={sg['bg']} color={sg['color']} bt={sg['bt']} bb={sg['bb']} text='{sg['text']}'")
