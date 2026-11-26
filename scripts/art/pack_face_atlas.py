"""Packs the 9 transparent Ge-chan face cells into a power-of-two atlas PNG + UV JSON."""

import json
import os
from PIL import Image

INBOX_FACE_DIR = "/home/kevin/coding/express-art-inbox/ge-chan/face"
OUT_ATLAS_PNG = "public/world/models/ge-chan-face-atlas.png"
OUT_ATLAS_JSON = "public/world/models/ge-chan-face-atlas.json"

ATLAS_W = 1024
ATLAS_H = 512
CELL_W = 256
CELL_H = 128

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


# Owner, 2026-11-27: "the chibi's eyes is too small, make it bigger like a
# typical chibi", with the face proportions of a Honkai-style chibi as the
# reference: tall oval eyes filling about half the face below the bangs. Each
# eye in an eye cell is scaled about its own centre, taller than wide, so the
# eyes grow without drifting apart; build_ge_chan.py sets them lower on the
# face. Mouths keep their size.
EYE_SCALE_X = 1.45
EYE_SCALE_Y = 1.62
# Outer corners droop a little (softer, rounder eyes); the stretch alone read stern.
EYE_TILT_DEG = 6.0


def enlarge_eyes(cell: Image.Image) -> Image.Image:
    """Scales the left and right eye of a 256x128 eye cell about their own centres."""
    out = Image.new("RGBA", cell.size, (0, 0, 0, 0))
    half = cell.width // 2
    for x0, tilt in ((0, EYE_TILT_DEG), (half, -EYE_TILT_DEG)):
        part = cell.crop((x0, 0, x0 + half, cell.height))
        box = part.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
        if not box:
            continue
        eye = part.crop(box)
        cx = x0 + (box[0] + box[2]) / 2
        cy = (box[1] + box[3]) / 2
        w = round(eye.width * EYE_SCALE_X)
        h = round(eye.height * EYE_SCALE_Y)
        eye = eye.resize((w, h), Image.Resampling.LANCZOS)
        eye = eye.rotate(tilt, resample=Image.Resampling.BICUBIC, expand=True)
        w, h = eye.size
        out.alpha_composite(eye, (round(cx - w / 2), round(cy - h / 2)))
    return out


def main() -> None:
    os.makedirs(os.path.dirname(OUT_ATLAS_PNG), exist_ok=True)
    atlas = Image.new("RGBA", (ATLAS_W, ATLAS_H), (0, 0, 0, 0))
    cells = {}

    for name, col, row in LAYOUT:
        src_path = os.path.join(INBOX_FACE_DIR, f"{name}.png")
        im = Image.open(src_path).convert("RGBA")
        if im.size != (CELL_W, CELL_H):
            im = im.resize((CELL_W, CELL_H), Image.Resampling.LANCZOS)
        if name.startswith("eye-"):
            im = enlarge_eyes(im)
        px = col * CELL_W
        py = row * CELL_H
        atlas.paste(im, (px, py), im)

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
