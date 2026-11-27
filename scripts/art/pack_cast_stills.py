"""Pack rendered cast & boss RGBA PNGs into optimized WebPs, provenance JSONs, and dual-ground contact sheets.

Run after `blender -b --python scripts/art/render_cast_stills.py`:
    python3 scripts/art/pack_cast_stills.py
"""

import datetime
import json
import os
import sys
from PIL import Image, ImageDraw, ImageFont

RAW_DIR = "/tmp/express_cast_stills_raw"
OUT_CAST_DIR = "public/world/cast"
PROV_DIR = "docs/kanban/active/express-living-worlds-26-11-2026/provenance/cast"
INBOX_SHEET_DIR = "/home/kevin/coding/express-art-inbox/cast-renders"

# Provenance records the day the stills were packed.
DATE_STR = datetime.date.today().isoformat()
MAX_BYTES = 120_000

STILLS = [
    {
        "name": "ge-chan-full",
        "size": (606, 1040),
        "source": "public/world/models/ge-chan.glb",
        "purpose": "2x full-body cast still of Ge-chan (rest pose, 3/4 view, transparent RGBA WebP)",
        "prompt": "Rendered in headless Blender 5.2.5 LTS (EEVEE) from public/world/models/ge-chan.glb (rest pose, eye-neutral + mouth-smile) with 3/4 camera, flat storybook key, warm golden rim, and #1f2a44 inverted-hull outline.",
    },
    {
        "name": "ge-chan-bust",
        "size": (606, 636),
        "source": "public/world/models/ge-chan.glb",
        "purpose": "2x head-and-shoulders bust still of Ge-chan for dialogue/tip cards (face centered in top 60%)",
        "prompt": "Rendered in headless Blender 5.2.5 LTS (EEVEE) from public/world/models/ge-chan.glb (rest pose, eye-neutral + mouth-smile), head-and-shoulders bust framing with flat key, warm golden rim, and #1f2a44 inverted-hull outline.",
    },
    {
        "name": "ge-chan-full-cheer",
        "size": (606, 1040),
        "source": "public/world/models/ge-chan.glb",
        "purpose": "2x celebratory mood full-body still of Ge-chan (cheer pose + eye-happy + mouth-open)",
        "prompt": "Rendered in headless Blender 5.2.5 LTS (EEVEE) from public/world/models/ge-chan.glb (cheer clip frame 13, eye-happy + mouth-open atlas cells) with 3/4 camera, flat storybook key, warm golden rim, and #1f2a44 inverted-hull outline.",
    },
    {
        "name": "ge-chan-full-worried",
        "size": (606, 1040),
        "source": "public/world/models/ge-chan.glb",
        "purpose": "2x worried mood full-body still of Ge-chan (worried pose + eye-worried + mouth-worried)",
        "prompt": "Rendered in headless Blender 5.2.5 LTS (EEVEE) from public/world/models/ge-chan.glb (worried clip frame 18, eye-worried + mouth-worried atlas cells) with 3/4 camera, flat storybook key, warm golden rim, and #1f2a44 inverted-hull outline.",
    },
    {
        "name": "a-zhu-full",
        "size": (560, 1040),
        "source": "public/world/models/a-zhu.glb",
        "purpose": "2x full-body cast still of A-zhu holding her bamboo flute (rest pose, 3/4 view, transparent RGBA WebP)",
        "prompt": "Rendered in headless Blender 5.2.5 LTS (EEVEE) from public/world/models/a-zhu.glb (rest pose, eye-neutral + mouth-smile) with 3/4 camera highlighting her bamboo flute and red tassel, flat storybook key, warm golden rim, and #1f2a44 inverted-hull outline.",
    },
    {
        "name": "a-zhu-bust",
        "size": (560, 588),
        "source": "public/world/models/a-zhu.glb",
        "purpose": "2x head-and-shoulders bust still of A-zhu for dialogue/tip cards (face centered in top 60%)",
        "prompt": "Rendered in headless Blender 5.2.5 LTS (EEVEE) from public/world/models/a-zhu.glb (rest pose, eye-neutral + mouth-smile), head-and-shoulders bust framing with flat key, warm golden rim, and #1f2a44 inverted-hull outline.",
    },
    {
        "name": "xiao-deng-full",
        "size": (720, 768),
        "source": "public/world/models/xiao-deng.glb",
        "purpose": "2x full-body cast still of Xiao Deng (tassel aligned to bottom edge, 3/4 view, transparent RGBA WebP)",
        "prompt": "Rendered in headless Blender 5.2.5 LTS (EEVEE) from public/world/models/xiao-deng.glb with warm inner paper glow, 3/4 camera, flat storybook key, warm golden rim, and #1f2a44 inverted-hull outline.",
    },
    {
        "name": "xiao-deng-bust",
        "size": (720, 756),
        "source": "public/world/models/xiao-deng.glb",
        "purpose": "2x close bust still of Xiao Deng for dialogue/tip cards (face centered in top 60%)",
        "prompt": "Rendered in headless Blender 5.2.5 LTS (EEVEE) from public/world/models/xiao-deng.glb with warm inner paper glow, bust framing centered on face, flat key, warm golden rim, and #1f2a44 inverted-hull outline.",
    },
    {
        "name": "boss-hsk1",
        "size": (640, 640),
        "source": "public/world/models/boss-hsk1.glb",
        "purpose": "2x boss encounter still of The Gate Lantern (3/4 view, fierce face, glowing ember, transparent RGBA WebP)",
        "prompt": "Rendered in headless Blender 5.2.5 LTS (EEVEE) from public/world/models/boss-hsk1.glb (the Hello Gate Watch-Lantern) with face_friendly hidden, boosted golden-orange ember and core emission + inner glow point light, 3/4 camera, dramatic warm rim, and a thin #3a1618 inverted-hull rim.",
    },
    {
        "name": "boss-hsk1-defeated",
        "size": (640, 640),
        "source": "public/world/models/boss-hsk1.glb",
        "purpose": "2x still of The Gate Lantern redeemed (friendly face, calm honey core, rope arms lowered) for beaten bosses on flat trails",
        "prompt": "Rendered in headless Blender 5.2.5 LTS (EEVEE) from public/world/models/boss-hsk1.glb with face_fierce hidden, a calm honey core glow, rope_l/rope_r turned 0.38 rad downward, 3/4 camera, warm rim, and a thin #3a1618 inverted-hull rim.",
    },
    {
        "name": "boss-hsk1-shadow",
        "size": (640, 640),
        "source": "public/world/models/boss-hsk1.glb",
        "purpose": "2x still of the shadow duel's Gate Lantern (ink-violet body, amethyst metal, lavender glow) for duel badges and the no-WebGL duel",
        "prompt": "Rendered in headless Blender 5.2.5 LTS (EEVEE) from public/world/models/boss-hsk1.glb with face_friendly hidden, materials overridden to ink-violet #1e1c36 and amethyst #5b4a8a, lavender #9f7aea emission, lavender rim lights, 3/4 camera, and a thin #120f22 inverted-hull rim.",
    },
]


def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def save_webp_under_budget(im: Image.Image, out_path: str) -> int:
    for q in (90, 86, 82, 78, 72):
        im.save(out_path, "WEBP", quality=q, method=6)
        sz = os.path.getsize(out_path)
        if sz <= MAX_BYTES:
            return sz
    raise RuntimeError(f"{out_path} exceeded {MAX_BYTES} bytes even at q=72 ({os.path.getsize(out_path)} bytes)")


def make_ground_contact_sheet(
    items: list[tuple[str, Image.Image, int]],
    bg_hex: str,
    fg_hex: str,
    border_hex: str,
    out_path: str,
) -> None:
    """Composite all 9 stills onto a single ground with bounding box guides & labels."""
    cols = 3
    rows = 3
    cell_w, cell_h = 440, 560
    pad = 24
    label_h = 42
    sheet_w = cols * cell_w + (cols + 1) * pad
    sheet_h = rows * (cell_h + label_h) + (rows + 1) * pad

    bg_rgb = hex_to_rgb(bg_hex)
    fg_rgb = hex_to_rgb(fg_hex)
    border_rgb = hex_to_rgb(border_hex)

    sheet = Image.new("RGBA", (sheet_w, sheet_h), (*bg_rgb, 255))
    draw = ImageDraw.Draw(sheet)

    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 16)
    except OSError:
        font = ImageFont.load_default()

    for idx, (label, im, sz_bytes) in enumerate(items):
        r = idx // cols
        c = idx % cols
        x0 = pad + c * (cell_w + pad)
        y0 = pad + r * (cell_h + label_h + pad)

        # Draw crisp frame box around logical aspect-ratio bounds so framing/feet alignment is obvious
        iw, ih = im.size
        scale = min((cell_w - 16) / iw, (cell_h - 16) / ih)
        nw, nh = max(1, int(round(iw * scale))), max(1, int(round(ih * scale)))
        resized = im.resize((nw, nh), Image.Resampling.LANCZOS)

        px = x0 + (cell_w - nw) // 2
        py = y0 + (cell_h - nh) // 2

        draw.rectangle([px - 1, py - 1, px + nw, py + nh], outline=(*border_rgb, 150), width=1)
        # For bust shots, draw a faint 60% horizontal guide to verify face is centered inside top 60%
        if "-bust" in label:
            y60 = py + int(round(nh * 0.60))
            draw.line([(px, y60), (px + nw, y60)], fill=(230, 180, 75, 130), width=1)

        sheet.alpha_composite(resized, (px, py))

        kb = sz_bytes / 1024.0
        caption = f"{label}  ({iw}x{ih}, {kb:.1f} KB)"
        draw.text((x0 + 4, y0 + cell_h + 10), caption, fill=(*fg_rgb, 255), font=font)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    sheet.convert("RGB").save(out_path, "PNG")


def main() -> None:
    os.makedirs(OUT_CAST_DIR, exist_ok=True)
    os.makedirs(PROV_DIR, exist_ok=True)
    os.makedirs(INBOX_SHEET_DIR, exist_ok=True)

    packed: list[tuple[str, Image.Image, int]] = []

    only = sys.argv[1] if len(sys.argv) > 1 else None
    for spec in STILLS:
        name = spec["name"]
        if only and not name.startswith(only):
            continue
        raw_png = os.path.join(RAW_DIR, f"{name}.png")
        if not os.path.exists(raw_png):
            raise FileNotFoundError(f"Missing rendered PNG: {raw_png}")

        im = Image.open(raw_png).convert("RGBA")
        assert im.size == spec["size"], f"{name}: expected {spec['size']}, got {im.size}"
        # Verify genuine transparency (corner pixel alpha must be 0)
        tl_alpha = im.getpixel((0, 0))[3]
        assert tl_alpha == 0, f"{name}: top-left pixel is not transparent (alpha={tl_alpha})"

        out_webp = os.path.join(OUT_CAST_DIR, f"{name}.webp")
        sz_bytes = save_webp_under_budget(im, out_webp)
        print(f"Packed {out_webp}: {im.size[0]}x{im.size[1]}, {sz_bytes:,} bytes ({sz_bytes/1024:.1f} KB)")

        # Re-open the WebP itself for the contact sheets so we inspect the EXACT shipped bytes!
        webp_im = Image.open(out_webp).convert("RGBA")
        packed.append((name, webp_im, sz_bytes))

        # Write provenance JSON
        prov_path = os.path.join(PROV_DIR, f"{name}.webp.json")
        prov = {
            "prompt": spec["prompt"],
            "model": f"blender-5.2.5-eevee ({spec['source']})",
            "date": DATE_STR,
            "purpose": spec["purpose"],
        }
        with open(prov_path, "w", encoding="utf-8") as f:
            json.dump(prov, f, indent=2)
            f.write("\n")

    night_sheet = os.path.join(INBOX_SHEET_DIR, "contact-night.png")
    paper_sheet = os.path.join(INBOX_SHEET_DIR, "contact-paper.png")
    make_ground_contact_sheet(packed, "#141c2e", "#e8ecf4", "#4b5a78", night_sheet)
    make_ground_contact_sheet(packed, "#fbfaf5", "#1f2a44", "#c9c4b6", paper_sheet)
    print(f"Wrote contact sheets:\n  {night_sheet}\n  {paper_sheet}")


if __name__ == "__main__":
    main()
