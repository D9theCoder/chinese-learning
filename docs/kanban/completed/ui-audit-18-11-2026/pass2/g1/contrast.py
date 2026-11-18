import re

def parse_vars(block):
    return dict(re.findall(r'--([\w-]+)\s*:\s*([^;]+);', block))

def extract_block(css, selector_pattern):
    m = re.search(selector_pattern, css)
    if not m:
        return ""
    i = css.index('{', m.start())
    d = 1
    j = i + 1
    while d and j < len(css):
        d += (css[j] == '{') - (css[j] == '}')
        j += 1
    return css[i+1:j-1]

base_css = open('app/styles/base.css').read()
quiz_css = open('components/quiz/quiz.css').read()
world_css = open('components/express/world/player/world-player.css').read()

light = parse_vars(extract_block(base_css, r':root\s*\{'))
dark = {**light, **parse_vars(extract_block(base_css, r':root\[data-theme="dark"\]:not\(:has\(\[data-world-screen\]\)\)\s*\{'))}
quiz_dark = {**dark, **parse_vars(extract_block(quiz_css, r':root\[data-theme="dark"\]\s*:is\(\.quiz-setup,\s*\.quiz-stage\)\s*\{'))}
world_night = {**light, **parse_vars(extract_block(world_css, r'\.world-player\s*\{'))}
world_paper = {**light, **parse_vars(extract_block(world_css, r'\.world-paper\s*\{'))}

def resolve(tokens, key):
    v = tokens.get(key, '').strip()
    for _ in range(4):
        m = re.fullmatch(r'var\(--([\w-]+)\)', v)
        if m:
            v = tokens.get(m.group(1), '').strip()
    return v

def parse_color(val):
    val = val.strip()
    if re.fullmatch(r'#[0-9a-fA-F]{6}', val):
        return tuple(int(val[i:i+2], 16) for i in (1, 3, 5)) + (1.0,)
    if re.fullmatch(r'#[0-9a-fA-F]{8}', val):
        return tuple(int(val[i:i+2], 16) for i in (1, 3, 5)) + (int(val[7:9], 16)/255.0,)
    m = re.fullmatch(r'rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*(?:/\s*([\d.]+)\s*)?\)', val)
    if m:
        return (int(m.group(1)), int(m.group(2)), int(m.group(3)), float(m.group(4) or 1.0))
    return None

def blend(fg, bg):
    a = fg[3]
    return (
        fg[0]*a + bg[0]*(1-a),
        fg[1]*a + bg[1]*(1-a),
        fg[2]*a + bg[2]*(1-a),
        1.0
    )

def lum(c):
    def f(v):
        v /= 255.0
        return v/12.92 if v <= 0.03928 else ((v+0.055)/1.055)**2.4
    return 0.2126*f(c[0]) + 0.7152*f(c[1]) + 0.0722*f(c[2])

def cr(c1, c2):
    l1, l2 = sorted((lum(c1), lum(c2)), reverse=True)
    return (l1 + 0.05) / (l2 + 0.05)

def check_pairs(title, tokens, pairs):
    print(f"=== {title} ===")
    for desc, a, b in pairs:
        ca = parse_color(a) if a.startswith('#') or a.startswith('rgb') else parse_color(resolve(tokens, a))
        cb = parse_color(b) if b.startswith('#') or b.startswith('rgb') else parse_color(resolve(tokens, b))
        if not ca or not cb:
            print(f"  {desc:48} UNRESOLVED ({a}, {b})")
            continue
        if ca[3] < 1.0 and cb[3] == 1.0:
            ca = blend(ca, cb)
        ratio = cr(ca, cb)
        print(f"  {desc:48} {ratio:5.2f}:1  ({a}={resolve(tokens,a) or a} vs {b}={resolve(tokens,b) or b})")

edge_pairs = [
    ("Primary button edge vs primary face", "primary", "primary-edge"),
    ("Primary button edge vs background", "background", "primary-edge"),
    ("Secondary button edge vs surface", "surface", "control-edge"),
    ("Secondary button edge vs background", "background", "control-edge"),
    ("Outline/ChoiceTile border vs surface", "surface", "control-border"),
    ("Muted segmented track vs control-edge", "muted", "control-edge"),
    ("Selected ChoiceTile edge vs accent", "accent", "accent-edge"),
    ("Correct ChoiceTile edge vs success-bg", "success-background", "success-edge"),
    ("Incorrect ChoiceTile edge vs danger-bg", "danger-background", "danger-edge"),
    ("Started ListCard edge vs surface", "surface", "area-lessons-edge"),
    ("Started ListCard edge vs background", "background", "area-lessons-edge"),
    ("Gold/Paper button edge vs on-night", "on-night", "on-night-edge"),
    ("Quiet border vs surface", "surface", "border"),
]

selection_pairs = [
    ("Segmented thumb (surface) vs track (muted)", "surface", "muted"),
    ("Segmented selected text vs surface", "primary", "surface"),
    ("Segmented unselected text vs muted", "muted-foreground", "muted"),
    ("Quiz chip selected (surface) vs night panel", "surface", "night"),
    ("Quiz chip selected text vs surface", "primary", "surface"),
    ("Quiz chip idle bg vs night panel", "rgb(255 255 255 / 0.08)", "night"),
    ("ChoiceTile selected bg (accent) vs surface", "accent", "surface"),
    ("ChoiceTile selected border vs accent", "selected-border", "accent"),
    ("ChoiceTile selected text vs accent", "primary", "accent"),
    ("Character chip selected vs surface", "accent", "surface"),
    ("Active nav item (primary) vs surface", "primary", "surface"),
]

text_pairs = [
    ("Body text (foreground) vs background", "foreground", "background"),
    ("Body text (foreground) vs surface", "foreground", "surface"),
    ("Muted text vs background", "muted-foreground", "background"),
    ("Muted text vs surface", "muted-foreground", "surface"),
    ("Muted text vs muted", "muted-foreground", "muted"),
    ("Primary button text vs primary", "primary-foreground", "primary"),
    ("Pinyin ink vs surface", "pinyin-ink", "surface"),
    ("Pinyin ink vs background", "pinyin-ink", "background"),
    ("Pinyin ink vs accent", "pinyin-ink", "accent"),
    ("Tone 1 vs surface", "tone-1", "surface"),
    ("Tone 2 vs surface", "tone-2", "surface"),
    ("Tone 3 vs surface", "tone-3", "surface"),
    ("Tone 4 vs surface", "tone-4", "surface"),
    ("Tone 1 vs accent", "tone-1", "accent"),
    ("Tone 2 vs accent", "tone-2", "accent"),
    ("Tone 3 vs accent", "tone-3", "accent"),
    ("Tone 4 vs accent", "tone-4", "accent"),
    ("Info text vs info-background", "info-text", "info-background"),
    ("Success text vs success-background", "success-text", "success-background"),
    ("Warning text vs warning-background", "warning-text", "warning-background"),
    ("Error text vs danger-background", "error-text", "danger-background"),
    ("Destructive text vs surface", "destructive", "surface"),
    ("Destructive text vs danger-background", "destructive", "danger-background"),
    ("Settings failed toast (#fff vs destructive)", "#ffffff", "destructive"),
    ("On-night vs night", "on-night", "night"),
    ("On-night-muted vs night", "on-night-muted", "night"),
    ("Gold vs night", "gold", "night"),
    ("Cinnabar vs surface", "cinnabar", "surface"),
    ("Seal text (primary-foreground) vs cinnabar", "primary-foreground", "cinnabar"),
    ("Word list/Grammar link focus vs surface", "focus", "surface"),
]

check_pairs("LIGHT: Pressable Edges & Borders", light, edge_pairs)
check_pairs("DARK: Pressable Edges & Borders", dark, edge_pairs)
check_pairs("LIGHT: Selection States", light, selection_pairs)
check_pairs("DARK: Selection States", dark, selection_pairs)
check_pairs("DARK: Text & Semantic Contrast", dark, text_pairs)
check_pairs("QUIZ DARK: Stage & Paper", quiz_dark, [
    ("Quiz paper vs night", "#142a2e", "night"),
    ("Quiz foreground vs quiz-paper", "foreground", "#142a2e"),
    ("Quiz wrong text vs quiz-wrong-bg", "#f6a9ac", "#3b1e21"),
    ("Quiz gold button text (night-deep) vs gold", "night-deep", "gold"),
])
check_pairs("EXPRESS WORLD: Night & Boss Controls", world_night, [
    ("World night control edge vs night", "night", "#0b1120"),
    ("World night control edge vs night-deep", "night-deep", "#0b1120"),
    ("World control-border vs night", "night", "control-border"),
    ("World boss ground vs cinnabar border", "boss-ground", "cinnabar") if "boss-ground" in world_night else ("World boss ground (#2a1416) vs cinnabar", "#2a1416", "#c8423b"),
    ("World boss cinnabar-deep edge vs night-deep", "night-deep", "#8f2a27"),
    ("World on-night-muted vs night-deep", "on-night-muted", "night-deep"),
    ("World pinyin-ink vs night", "pinyin-ink", "night"),
    ("World choice-tile selected vs night", "accent", "night"),
])
