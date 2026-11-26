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


def main() -> None:
    os.makedirs(os.path.dirname(OUT_ATLAS_PNG), exist_ok=True)
    atlas = Image.new("RGBA", (ATLAS_W, ATLAS_H), (0, 0, 0, 0))
    cells = {}

    for name, col, row in LAYOUT:
        src_path = os.path.join(INBOX_FACE_DIR, f"{name}.png")
        im = Image.open(src_path).convert("RGBA")
        if im.size != (CELL_W, CELL_H):
            im = im.resize((CELL_W, CELL_H), Image.Resampling.LANCZOS)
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
