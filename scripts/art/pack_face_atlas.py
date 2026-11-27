"""Generates and packs the 9 transparent Ge-chan face cells into a power-of-two atlas PNG + UV JSON.

Draws crisp 4x-supersampled anime chibi eyes and mouths in Ge-chan's emerald-green
and navy-ink palette with Honkai-chibi proportions: tall luminous oval eyes,
graceful sleek upper lashes hugging the iris, delicate thin brows, soft feathered
cheek blush, and dainty low chibi mouths.
"""

import json
import math
import os
from PIL import Image, ImageDraw, ImageFilter

OUT_ATLAS_PNG = "public/world/models/ge-chan-face-atlas.png"
OUT_ATLAS_JSON = "public/world/models/ge-chan-face-atlas.json"

ATLAS_W = 1024
ATLAS_H = 512
CELL_W = 256
CELL_H = 128
SS = 4  # 4x supersampling -> 1024x512 per cell downsampled with LANCZOS

# 4x4 grid of 256x128 cells (exact 0.25 UV increments, power-of-two texture)
LAYOUT = [
    ("eye-neutral", 0, 0),
    ("eye-blink", 1, 0),
    ("eye-happy", 2, 0),
    ("eye-surprised", 3, 0),
    ("eye-worried", 0, 1),
    ("mouth-smile", 0, 2),
    ("mouth-open", 1, 2),
    ("mouth-o", 2, 2),
    ("mouth-worried", 3, 2),
]

# Ge-chan's established face palette
INK_NAVY = (31, 42, 68, 255)
INK_BROW = (48, 64, 94, 215)
INK_MOUTH = (66, 40, 48, 255)
SCLERA_WHITE = (252, 253, 255, 255)
SCLERA_SHADE = (214, 224, 240, 255)
IRIS_TOP = (18, 86, 62, 255)
IRIS_MID = (34, 152, 102, 255)
IRIS_LOW = (118, 226, 172, 255)
IRIS_GLOW = (194, 250, 220, 255)
PUPIL_DARK = (15, 56, 46, 255)
SPARKLE_GOLD = (255, 224, 128, 255)
HIGHLIGHT_WHITE = (255, 255, 255, 255)
BLUSH_PINK = (238, 120, 124)
MOUTH_INNER = (226, 104, 100, 255)
MOUTH_TONGUE = (246, 156, 146, 255)


def _lerp_color(c0: tuple[int, ...], c1: tuple[int, ...], t: float) -> tuple[int, int, int, int]:
    t = max(0.0, min(1.0, t))
    return (
        int(round(c0[0] + (c1[0] - c0[0]) * t)),
        int(round(c0[1] + (c1[1] - c0[1]) * t)),
        int(round(c0[2] + (c1[2] - c0[2]) * t)),
        255,
    )


def _cubic_bezier(
    p0: tuple[float, float],
    p1: tuple[float, float],
    p2: tuple[float, float],
    p3: tuple[float, float],
    steps: int = 36,
) -> list[tuple[float, float]]:
    pts = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def _draw_tapered_stroke(
    draw: ImageDraw.ImageDraw,
    pts: list[tuple[float, float]],
    widths: list[float],
    color: tuple[int, int, int, int],
) -> None:
    """Draw a smooth variable-width ribbon along a polyline."""
    left_side = []
    right_side = []
    n = len(pts)
    for i, (x, y) in enumerate(pts):
        if i == 0:
            dx, dy = pts[1][0] - x, pts[1][1] - y
        elif i == n - 1:
            dx, dy = x - pts[-2][0], y - pts[-2][1]
        else:
            dx, dy = pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1]
        length = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / length, dx / length
        r = widths[i] * 0.5
        left_side.append((x + nx * r, y + ny * r))
        right_side.append((x - nx * r, y - ny * r))
    poly = left_side + list(reversed(right_side))
    draw.polygon(poly, fill=color)
    for (x, y), w in ((pts[0], widths[0]), (pts[-1], widths[-1])):
        r = w * 0.5
        if r >= 1.0:
            draw.ellipse((x - r, y - r, x + r, y + r), fill=color)


def _add_soft_blush(canvas: Image.Image, cx: float, cy: float, rx: float, ry: float, strength: float = 0.48) -> None:
    """Add a smooth airbrushed rosy cheek blush patch with pure pink RGB (no dark blur fringe)."""
    # Fill transparent background with BLUSH_PINK RGB (alpha=0) so GaussianBlur never mixes black!
    blush = Image.new("RGBA", canvas.size, (*BLUSH_PINK, 0))
    d = ImageDraw.Draw(blush)
    alpha = int(round(255 * strength))
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(*BLUSH_PINK, alpha))
    blush = blush.filter(ImageFilter.GaussianBlur(radius=ry * 0.72))
    canvas.alpha_composite(blush)


def _draw_open_eye(
    canvas: Image.Image,
    cx: float,
    cy: float,
    side: int,  # -1 = viewer left eye, +1 = viewer right eye
    mode: str = "neutral",  # "neutral" | "surprised" | "worried"
) -> None:
    """Draw one large, luminous anime chibi eye with graceful sleek upper lash."""
    scale_y = 1.04 if mode == "surprised" else 0.95 if mode == "worried" else 1.0
    # Lush big tall-oval chibi eyes matching Honkai chibi reference proportions
    rx = 148.0
    ry = 166.0 * scale_y

    # Soft rosy cheek blush right below outer lower edge of each eye
    blush_x = cx + side * rx * 0.66
    blush_y = cy + ry * 0.96
    _add_soft_blush(canvas, blush_x, blush_y, rx=86.0, ry=34.0, strength=0.48 if mode != "worried" else 0.54)

    # Smooth rounded almond sclera mask (upper lid sits warmly across the iris top, no startled white gap)
    mask = Image.new("L", canvas.size, 0)
    md = ImageDraw.Draw(mask)
    contour = []
    for k in range(64):
        ang = 2.0 * math.pi * k / 64.0
        ca = math.cos(ang)
        sa = math.sin(ang)
        ex = cx + rx * ca
        outer = max(0.0, ca * side)
        # Gentle outer droop + softer upper arch so the eyes read sweet and warm
        ey = cy + ry * sa + (14.0 * outer if sa < 0.25 else 5.0 * outer)
        if sa < 0.0:
            # Slightly flatter warm upper lid hugging the iris
            ey += 10.0 * (-sa) * (0.6 + 0.4 * (1.0 - abs(ca)))
        if mode == "worried" and sa < 0.0 and ca * side < 0.0:
            ey += 16.0 * (-ca * side) * (-sa)
        contour.append((ex, ey))
    md.polygon(contour, fill=255)

    # Sclera layer with soft top shadow under the lash
    eye_layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ed = ImageDraw.Draw(eye_layer)
    ed.polygon(contour, fill=SCLERA_WHITE)
    shade_h = int(ry * 0.52)
    for dy in range(-int(ry) - 8, -int(ry) + shade_h):
        t = (dy - (-int(ry) - 8)) / max(1, shade_h)
        col = _lerp_color(SCLERA_SHADE, SCLERA_WHITE, t * t)
        y = int(round(cy + dy))
        ed.line((cx - rx - 10, y, cx + rx + 10, y), fill=col)

    # Large luminous emerald iris filling the eye warmly (top tucked slightly under upper lash!)
    irx = rx * (0.76 if mode == "surprised" else 0.83)
    iry = ry * (0.85 if mode == "surprised" else 0.94)
    icx = cx - side * 5.0
    icy = cy - 4.0 if mode != "surprised" else cy + 2.0

    iris_mask = Image.new("L", canvas.size, 0)
    ImageDraw.Draw(iris_mask).ellipse((icx - irx, icy - iry, icx + irx, icy + iry), fill=255)
    iris_grad = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    igd = ImageDraw.Draw(iris_grad)
    y0 = int(round(icy - iry))
    y1 = int(round(icy + iry))
    for y in range(y0, y1 + 1):
        t = (y - y0) / max(1, y1 - y0)
        if t < 0.42:
            col = _lerp_color(IRIS_TOP, IRIS_MID, t / 0.42)
        elif t < 0.76:
            col = _lerp_color(IRIS_MID, IRIS_LOW, (t - 0.42) / 0.34)
        else:
            col = _lerp_color(IRIS_LOW, IRIS_GLOW, (t - 0.76) / 0.24)
        igd.line((icx - irx - 2, y, icx + irx + 2, y), fill=col)

    # Soft luminous lower crescent inside iris
    glow_layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(glow_layer).ellipse(
        (icx - irx * 0.72, icy + iry * 0.14, icx + irx * 0.72, icy + iry * 0.92),
        fill=(196, 252, 222, 185),
    )
    glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(radius=11.0))
    iris_grad.alpha_composite(glow_layer)

    # Soft dark emerald pupil
    prx = irx * (0.37 if mode == "surprised" else 0.44)
    pry = iry * (0.38 if mode == "surprised" else 0.45)
    p_layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(p_layer).ellipse((icx - prx, icy - pry * 1.02, icx + prx, icy + pry * 0.94), fill=PUPIL_DARK)
    p_layer = p_layer.filter(ImageFilter.GaussianBlur(radius=3.5))
    iris_grad.alpha_composite(p_layer)

    # Soft upper-iris shadow cast by upper lash for jewel depth
    ring_layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(ring_layer).arc(
        (icx - irx * 0.95, icy - iry * 0.95, icx + irx * 0.95, icy + iry * 0.45),
        start=190,
        end=350,
        fill=(14, 58, 46, 160),
        width=22,
    )
    ring_layer = ring_layer.filter(ImageFilter.GaussianBlur(radius=7.0))
    iris_grad.alpha_composite(ring_layer)

    # Clean thin navy iris outline
    ImageDraw.Draw(iris_grad).ellipse((icx - irx, icy - iry, icx + irx, icy + iry), outline=INK_NAVY, width=7)
    eye_layer.paste(iris_grad, (0, 0), iris_mask)

    # Bright anime catchlights (consistent upper-left key light)
    hl = ImageDraw.Draw(eye_layer)
    hx1 = icx - irx * 0.40
    hy1 = icy - iry * 0.30
    hl.ellipse((hx1 - 28, hy1 - 32, hx1 + 28, hy1 + 32), fill=HIGHLIGHT_WHITE)
    hl.ellipse((hx1 + 26, hy1 + 22, hx1 + 42, hy1 + 38), fill=HIGHLIGHT_WHITE)
    hx2 = icx + irx * 0.40
    hy2 = icy + iry * 0.42
    hl.ellipse((hx2 - 15, hy2 - 15, hx2 + 15, hy2 + 15), fill=SPARKLE_GOLD)
    hl.ellipse((hx2 - 10, hy2 - 10, hx2 + 10, hy2 + 10), fill=HIGHLIGHT_WHITE)
    hx3 = icx + irx * 0.34
    hy3 = icy - iry * 0.28
    hl.ellipse((hx3 - 9, hy3 - 9, hx3 + 9, hy3 + 9), fill=SPARKLE_GOLD)
    if mode == "worried":
        hl.ellipse((icx - irx * 0.28, icy + iry * 0.56, icx + irx * 0.08, icy + iry * 0.74), fill=(255, 255, 255, 220))

    clipped = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    clipped.paste(eye_layer, (0, 0), mask)
    canvas.alpha_composite(clipped)

    # Sleek, graceful upper lash hugging the top of the contour (never chunky or angry)
    d = ImageDraw.Draw(canvas)
    inner_x = cx - side * rx * 0.96
    outer_x = cx + side * rx * 1.07
    top_y = cy - ry * 0.93
    lash_pts = _cubic_bezier(
        (inner_x, cy - ry * 0.04 + (16.0 if mode == "worried" else 0.0)),
        (cx - side * rx * 0.52, top_y - 12.0),
        (cx + side * rx * 0.56, top_y - 2.0),
        (outer_x, cy + ry * 0.14),
        steps=40,
    )
    lash_widths = []
    for i in range(len(lash_pts)):
        t = i / (len(lash_pts) - 1)
        w = 8.0 + 18.0 * math.sin(math.pi * (t**0.80)) + 5.0 * (t * (1.0 - t) * 4.0)
        lash_widths.append(w)
    _draw_tapered_stroke(d, lash_pts, lash_widths, INK_NAVY)

    # Small graceful outer lash wing
    flick_pts = _cubic_bezier(
        (cx + side * rx * 0.94, cy - ry * 0.04),
        (cx + side * rx * 1.07, cy + ry * 0.02),
        (cx + side * rx * 1.14, cy - ry * 0.03),
        (cx + side * rx * 1.18, cy - ry * 0.11),
        steps=16,
    )
    _draw_tapered_stroke(d, flick_pts, [12.0 * (1.0 - i / 16.0) + 2.0 for i in range(17)], INK_NAVY)

    # Soft subtle lower lid line
    low_pts = _cubic_bezier(
        (cx - side * rx * 0.52, cy + ry * 0.96),
        (cx - side * rx * 0.14, cy + ry * 1.02),
        (cx + side * rx * 0.24, cy + ry * 1.02),
        (cx + side * rx * 0.58, cy + ry * 0.94),
        steps=24,
    )
    low_widths = [2.5 + 5.0 * math.sin(math.pi * i / 24.0) for i in range(25)]
    _draw_tapered_stroke(d, low_pts, low_widths, INK_NAVY)

    # Delicate thin eyebrow peeking softly under bangs
    if mode == "worried":
        brow_pts = _cubic_bezier(
            (cx - side * rx * 0.68, top_y - 62.0),
            (cx - side * rx * 0.20, top_y - 40.0),
            (cx + side * rx * 0.28, top_y - 28.0),
            (cx + side * rx * 0.76, top_y - 22.0),
            steps=24,
        )
    elif mode == "surprised":
        brow_pts = _cubic_bezier(
            (cx - side * rx * 0.58, top_y - 52.0),
            (cx - side * rx * 0.16, top_y - 72.0),
            (cx + side * rx * 0.30, top_y - 68.0),
            (cx + side * rx * 0.68, top_y - 44.0),
            steps=24,
        )
    else:
        brow_pts = _cubic_bezier(
            (cx - side * rx * 0.54, top_y - 42.0),
            (cx - side * rx * 0.10, top_y - 54.0),
            (cx + side * rx * 0.34, top_y - 48.0),
            (cx + side * rx * 0.70, top_y - 34.0),
            steps=24,
        )
    brow_widths = [2.5 + 6.0 * math.sin(math.pi * i / 24.0) for i in range(25)]
    _draw_tapered_stroke(d, brow_pts, brow_widths, INK_BROW)


def _draw_closed_eye(canvas: Image.Image, cx: float, cy: float, side: int, happy: bool) -> None:
    """Draw sleek closed/blinking or happy smiling chibi eyes + soft cheek blush."""
    rx = 142.0
    ry = 156.0
    _add_soft_blush(canvas, cx + side * rx * 0.64, cy + ry * 0.90, rx=88.0, ry=36.0, strength=0.56 if happy else 0.46)

    d = ImageDraw.Draw(canvas)
    if happy:
        arc_pts = _cubic_bezier(
            (cx - side * rx * 0.90, cy + 26.0),
            (cx - side * rx * 0.40, cy - 62.0),
            (cx + side * rx * 0.46, cy - 58.0),
            (cx + side * rx * 0.96, cy + 32.0),
            steps=36,
        )
        widths = [7.0 + 19.0 * math.sin(math.pi * i / 36.0) for i in range(37)]
        _draw_tapered_stroke(d, arc_pts, widths, INK_NAVY)
        brow_pts = _cubic_bezier(
            (cx - side * rx * 0.54, cy - 114.0),
            (cx - side * rx * 0.10, cy - 134.0),
            (cx + side * rx * 0.34, cy - 128.0),
            (cx + side * rx * 0.68, cy - 106.0),
            steps=22,
        )
    else:
        arc_pts = _cubic_bezier(
            (cx - side * rx * 0.88, cy - 8.0),
            (cx - side * rx * 0.38, cy + 48.0),
            (cx + side * rx * 0.46, cy + 50.0),
            (cx + side * rx * 1.00, cy + 6.0),
            steps=36,
        )
        widths = [7.0 + 18.0 * math.sin(math.pi * i / 36.0) for i in range(37)]
        _draw_tapered_stroke(d, arc_pts, widths, INK_NAVY)
        flick_pts = _cubic_bezier(
            (cx + side * rx * 0.84, cy + 24.0),
            (cx + side * rx * 0.98, cy + 34.0),
            (cx + side * rx * 1.06, cy + 34.0),
            (cx + side * rx * 1.14, cy + 26.0),
            steps=12,
        )
        _draw_tapered_stroke(d, flick_pts, [10.0 * (1.0 - i / 12.0) + 2.0 for i in range(13)], INK_NAVY)
        brow_pts = _cubic_bezier(
            (cx - side * rx * 0.54, cy - 84.0),
            (cx - side * rx * 0.10, cy - 96.0),
            (cx + side * rx * 0.34, cy - 90.0),
            (cx + side * rx * 0.70, cy - 72.0),
            steps=22,
        )
    brow_widths = [2.5 + 6.0 * math.sin(math.pi * i / 22.0) for i in range(23)]
    _draw_tapered_stroke(d, brow_pts, brow_widths, INK_BROW)


def render_eye_cell(name: str) -> Image.Image:
    w, h = CELL_W * SS, CELL_H * SS
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    cx_l = w * 0.305
    cx_r = w * 0.695
    cy = h * 0.515

    if name == "eye-neutral":
        _draw_open_eye(canvas, cx_l, cy, -1, "neutral")
        _draw_open_eye(canvas, cx_r, cy, +1, "neutral")
    elif name == "eye-surprised":
        _draw_open_eye(canvas, cx_l, cy, -1, "surprised")
        _draw_open_eye(canvas, cx_r, cy, +1, "surprised")
    elif name == "eye-worried":
        _draw_open_eye(canvas, cx_l, cy + 8.0, -1, "worried")
        _draw_open_eye(canvas, cx_r, cy + 8.0, +1, "worried")
    elif name == "eye-happy":
        _draw_closed_eye(canvas, cx_l, cy + 16.0, -1, happy=True)
        _draw_closed_eye(canvas, cx_r, cy + 16.0, +1, happy=True)
    elif name == "eye-blink":
        _draw_closed_eye(canvas, cx_l, cy + 20.0, -1, happy=False)
        _draw_closed_eye(canvas, cx_r, cy + 20.0, +1, happy=False)
    else:
        raise ValueError(f"Unknown eye cell: {name}")

    # Resample premultiplied ("RGBa"): straight RGBA would pull the transparent
    # black around soft edges into them, and the blush rendered as a grey smudge.
    return canvas.convert("RGBa").resize((CELL_W, CELL_H), Image.Resampling.LANCZOS).convert("RGBA")


def render_mouth_cell(name: str) -> Image.Image:
    w, h = CELL_W * SS, CELL_H * SS
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)
    cx, cy = w * 0.5, h * 0.52

    if name == "mouth-smile":
        # Small dainty curved chibi smile (matching Honkai chibi reference scale, crisp at small sizes)
        pts = _cubic_bezier(
            (cx - 98.0, cy - 18.0),
            (cx - 40.0, cy + 40.0),
            (cx + 40.0, cy + 40.0),
            (cx + 98.0, cy - 18.0),
            steps=32,
        )
        widths = [7.5 + 12.5 * math.sin(math.pi * i / 32.0) for i in range(33)]
        _draw_tapered_stroke(d, pts, widths, INK_MOUTH)
    elif name == "mouth-open":
        # Joyful compact chibi D-mouth with soft pink tongue
        top_pts = _cubic_bezier(
            (cx - 90.0, cy - 32.0),
            (cx - 32.0, cy - 40.0),
            (cx + 32.0, cy - 40.0),
            (cx + 90.0, cy - 32.0),
            steps=24,
        )
        bot_pts = _cubic_bezier(
            (cx + 90.0, cy - 32.0),
            (cx + 80.0, cy + 88.0),
            (cx - 80.0, cy + 88.0),
            (cx - 90.0, cy - 32.0),
            steps=32,
        )
        poly = top_pts + bot_pts[1:]
        m_mask = Image.new("L", (w, h), 0)
        ImageDraw.Draw(m_mask).polygon(poly, fill=255)
        m_fill = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        md = ImageDraw.Draw(m_fill)
        md.polygon(poly, fill=MOUTH_INNER)
        md.ellipse((cx - 64.0, cy + 8.0, cx + 64.0, cy + 92.0), fill=MOUTH_TONGUE)
        canvas.paste(m_fill, (0, 0), m_mask)
        d.line(poly + [poly[0]], fill=INK_MOUTH, width=11, joint="curve")
    elif name == "mouth-o":
        # Small cute rounded oval talking / surprised mouth
        rx, ry = 42.0, 50.0
        m_mask = Image.new("L", (w, h), 0)
        ImageDraw.Draw(m_mask).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
        m_fill = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        md = ImageDraw.Draw(m_fill)
        md.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=MOUTH_INNER)
        md.ellipse((cx - rx * 0.78, cy + 6.0, cx + rx * 0.78, cy + ry * 1.04), fill=MOUTH_TONGUE)
        canvas.paste(m_fill, (0, 0), m_mask)
        d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=INK_MOUTH, width=11)
    elif name == "mouth-worried":
        # Cute small gentle wavy worried chibi mouth
        pts = []
        steps = 40
        for i in range(steps + 1):
            t = i / steps
            x = cx + (t - 0.5) * 168.0
            arch = -22.0 * math.sin(math.pi * t)
            wobble = 8.0 * math.sin(3.0 * math.pi * t) * math.sin(math.pi * t)
            y = cy + 16.0 + arch + wobble
            pts.append((x, y))
        widths = [5.0 + 8.5 * math.sin(math.pi * i / steps) for i in range(steps + 1)]
        _draw_tapered_stroke(d, pts, widths, INK_MOUTH)
    else:
        raise ValueError(f"Unknown mouth cell: {name}")

    # Resample premultiplied ("RGBa"): straight RGBA would pull the transparent
    # black around soft edges into them, and the blush rendered as a grey smudge.
    return canvas.convert("RGBa").resize((CELL_W, CELL_H), Image.Resampling.LANCZOS).convert("RGBA")


def main() -> None:
    os.makedirs(os.path.dirname(OUT_ATLAS_PNG), exist_ok=True)
    atlas = Image.new("RGBA", (ATLAS_W, ATLAS_H), (0, 0, 0, 0))
    cells = {}

    for name, col, row in LAYOUT:
        im = render_eye_cell(name) if name.startswith("eye-") else render_mouth_cell(name)
        px = col * CELL_W
        py = row * CELL_H
        # A plain copy: the cells never overlap, and pasting with the cell as its own
        # mask multiplies its colour by its alpha over the transparent black atlas,
        # which turned the soft blush into a grey smudge in three.js.
        atlas.paste(im, (px, py))

        u = px / ATLAS_W
        w = CELL_W / ATLAS_W
        h = CELL_H / ATLAS_H
        # Standard WebGL/three.js TextureLoader (flipY = true): v=0 is bottom of image
        v_flip_y_true = 1.0 - (py + CELL_H) / ATLAS_H
        # glTF / three.js GLTFLoader (flipY = false): v=0 is top of image
        v_flip_y_false = py / ATLAS_H

        cells[name] = {
            "x": px,
            "y": py,
            "width": CELL_W,
            "height": CELL_H,
            "uv": {"u": u, "v": v_flip_y_true, "w": w, "h": h},
            "uvGltf": {"u": u, "v": v_flip_y_false, "w": w, "h": h},
        }

    atlas.save(OUT_ATLAS_PNG, "PNG", optimize=True)
    manifest = {
        "image": "ge-chan-face-atlas.png",
        "width": ATLAS_W,
        "height": ATLAS_H,
        "cellWidth": CELL_W,
        "cellHeight": CELL_H,
        "defaultEyes": "eye-neutral",
        "defaultMouth": "mouth-smile",
        "notes": "Use `uv` with THREE.TextureLoader (flipY=true) or `uvGltf` with GLTFLoader textures (flipY=false): map.repeat.set(rect.w, rect.h); map.offset.set(rect.u, rect.v).",
        "cells": cells,
    }
    with open(OUT_ATLAS_JSON, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")

    print(f"Packed {len(cells)} cells into {OUT_ATLAS_PNG} ({ATLAS_W}x{ATLAS_H}) and {OUT_ATLAS_JSON}")


if __name__ == "__main__":
    main()
