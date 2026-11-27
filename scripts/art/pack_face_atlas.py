"""Pack Ge-chan's 4x4 animated face atlas aligned pixel-for-pixel to front-anchor.png.

Extracts `eye-neutral` and `mouth-smile` directly from `front-anchor.png` so the
resting 2D puppet matches the hero illustration identically, and extracts the other
expressions (`eye-blink`, `eye-happy`, `eye-surprised`, `eye-worried`, `mouth-open`,
`mouth-o`, `mouth-worried`) from `expressions.png`, auto-scaled and centroid-locked
to the exact same eye/mouth box on `front-anchor.png`.

Outputs:
  - public/world/models/ge-chan-face-atlas.png  (1024x512 RGBA, 4x4 grid of 256x128 cells)
  - public/world/models/ge-chan-face-atlas.json (UV metadata for three.js)

Run:
    python3 scripts/art/pack_face_atlas.py
"""

import json
import os
import numpy as np
from PIL import Image, ImageFilter

ANCHOR_PATH = "/home/kevin/coding/express-art-inbox/ge-chan/chibi-views/front-anchor.png"
EXPR_PATH = "/home/kevin/coding/express-art-inbox/ge-chan/chibi-views/expressions.png"
OUT_ATLAS_PNG = "public/world/models/ge-chan-face-atlas.png"
OUT_ATLAS_JSON = "public/world/models/ge-chan-face-atlas.json"
DEBUG_PREVIEW_PNG = "/home/kevin/coding/express-art-inbox/ge-chan/chibi-views/face-atlas-on-skin.png"

ATLAS_W = 1024
ATLAS_H = 512
CELL_W = 256
CELL_H = 128

# Exact pixel boxes on front-anchor.png (896x1200) — exact 2:1 aspect matching 256x128 cells
ANCHOR_EYE_BOX = (256, 422, 640, 614)    # 384x192 centered at (448, 518)
ANCHOR_MOUTH_BOX = (376, 556, 520, 628)  # 144x72  centered at (448, 592)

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

EYE_SRC = {
    "eye-blink": (1, 0),
    "eye-happy": (2, 0),
    "eye-surprised": (3, 0),
    "eye-worried": (0, 1),
}

MOUTH_SRC = {
    "mouth-open": (1, 1),
    "mouth-o": (2, 1),
    "mouth-worried": (0, 1),
}


def find_eye_centers(arr: np.ndarray, y0: int, y1: int, lx0: int, lx1: int, rx0: int, rx1: int):
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    dark = (r < 95) & (g < 95) & (b < 125)

    def center(x0: int, x1: int):
        ys, xs = np.where(dark[y0:y1, x0:x1])
        if len(xs) == 0:
            return ((x0 + x1) * 0.5, (y0 + y1) * 0.5)
        return (x0 + float(np.median(xs)), y0 + float(np.median(ys)))

    return center(lx0, lx1), center(rx0, rx1)


def extract_eyes_from_crop(
    crop_rgb: Image.Image,
    elx: float,
    ely: float,
    erx: float,
    ery: float,
    scale: float,
    name: str,
) -> Image.Image:
    """Extract clean transparent RGBA eyes + cheek blush from a 2:1 face crop."""
    arr = np.array(crop_rgb, dtype=np.float32)
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w]

    # Sample clean nose-bridge skin color strictly between the eyes
    cx_i = int(round(0.5 * (elx + erx)))
    cy_i = int(round(0.5 * (ely + ery)))
    pad_x = max(8, int(round(12 * scale)))
    pad_y1 = max(6, int(round(10 * scale)))
    pad_y2 = max(12, int(round(20 * scale)))
    skin_patch = arr[max(0, cy_i - pad_y1):min(h, cy_i + pad_y2), max(0, cx_i - pad_x):min(w, cx_i + pad_x), :]
    skin = np.median(skin_patch.reshape(-1, 3), axis=0)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    def soft_oval(cx: float, cy: float, rx_r: float, ry_r: float, feather: float = 0.24) -> np.ndarray:
        d = np.sqrt(((xx - cx) / rx_r) ** 2 + ((yy - cy) / ry_r) ** 2)
        return np.clip((1.0 + feather - d) / feather, 0.0, 1.0)

    if name in ("eye-neutral", "eye-surprised", "eye-worried"):
        eye_mask = np.maximum(
            soft_oval(elx, ely, 36.0 * scale, 29.0 * scale, 0.24),
            soft_oval(erx, ery, 36.0 * scale, 29.0 * scale, 0.24),
        )
    else:
        eye_mask = np.maximum(
            soft_oval(elx, ely + 2.0 * scale, 35.0 * scale, 18.0 * scale, 0.28),
            soft_oval(erx, ery + 2.0 * scale, 35.0 * scale, 18.0 * scale, 0.28),
        )

    blush_mask = np.maximum(
        soft_oval(elx + 1.0 * scale, ely + 28.0 * scale, 22.0 * scale, 12.0 * scale, 0.55),
        soft_oval(erx - 1.0 * scale, ery + 28.0 * scale, 22.0 * scale, 12.0 * scale, 0.55),
    )

    core_l = ((xx - elx) / (30.0 * scale)) ** 2 + ((yy - (ely + 2.0 * scale)) / (25.0 * scale)) ** 2 <= 1.0
    core_r = ((xx - erx) / (30.0 * scale)) ** 2 + ((yy - (ery + 2.0 * scale)) / (25.0 * scale)) ** 2 <= 1.0
    in_core = (core_l | core_r) if name in ("eye-neutral", "eye-surprised", "eye-worried") else np.zeros((h, w), dtype=bool)
    is_mint = (g > r + 2.0) & (r > 130) & (g > 152) & (~in_core)
    dil_k = 7 if scale > 1.3 else 5
    mint_dil = np.array(Image.fromarray((is_mint.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(dil_k))) > 0
    hair_mask = mint_dil & (~in_core)

    diff = np.linalg.norm(arr - skin[None, None, :], axis=2)
    thresh = 18.0 if name in ("eye-blink", "eye-happy") else 11.0
    ramp = 16.0 if name in ("eye-blink", "eye-happy") else 14.0
    alpha = np.clip((diff - thresh) / ramp, 0.0, 1.0) * eye_mask

    if name in ("eye-neutral", "eye-surprised", "eye-worried"):
        not_peach = (r - b) < 16.5
        bright_sclera = (r > 230) & (g > 224) & (b > 220)
        solid_eye = in_core & (not_peach | bright_sclera | (np.mean(arr, axis=2) < np.mean(skin) - 9.0))
        alpha = np.where(solid_eye, 1.0, alpha)

    skin_rg = skin[0] - skin[1]
    pinkness = np.maximum(0.0, (r - g) - skin_rg - 3.0)
    blush_a = np.clip(pinkness / 22.0, 0.0, 0.78) * blush_mask
    alpha = np.maximum(alpha, blush_a)

    alpha = np.where(hair_mask, 0.0, alpha)
    edge_x = np.minimum(xx, w - 1 - xx) / (6.0 * scale)
    edge_y = np.minimum(yy, h - 1 - yy) / (6.0 * scale)
    alpha = alpha * np.clip(np.minimum(edge_x, edge_y), 0.0, 1.0)

    rgb = arr.copy()
    blush_only = (blush_a > 0.04) & (eye_mask < 0.15)
    rgb[blush_only, 0] = np.clip(rgb[blush_only, 0] * 1.04, 0, 255)
    rgb[blush_only, 1] = np.clip(rgb[blush_only, 1] * 0.88, 0, 255)
    rgb[blush_only, 2] = np.clip(rgb[blush_only, 2] * 0.90, 0, 255)

    rgba = np.dstack([rgb, np.clip(alpha * 255.0, 0, 255)]).astype(np.uint8)
    im = Image.fromarray(rgba, "RGBA")
    return im.convert("RGBa").resize((CELL_W, CELL_H), Image.Resampling.LANCZOS).convert("RGBA")


def extract_mouth_from_crop(crop_rgb: Image.Image, skin: np.ndarray, name: str) -> Image.Image:
    arr = np.array(crop_rgb, dtype=np.float32)
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w]

    diff = np.linalg.norm(arr - skin[None, None, :], axis=2)
    thresh = 10.0 if name == "mouth-smile" else 16.0
    ramp = 12.0 if name == "mouth-smile" else 14.0
    alpha = np.clip((diff - thresh) / ramp, 0.0, 1.0)

    ry_frac = 0.34 if name in ("mouth-open", "mouth-o") else 0.24
    rx_frac = 0.32 if name in ("mouth-open", "mouth-o") else 0.30
    oval = ((xx - w * 0.5) / (w * rx_frac)) ** 2 + ((yy - h * 0.48) / (h * ry_frac)) ** 2
    alpha = alpha * np.clip((1.08 - oval) / 0.26, 0.0, 1.0)

    if name in ("mouth-open", "mouth-o"):
        inner = ((xx - w * 0.5) / (w * 0.22)) ** 2 + ((yy - h * 0.48) / (h * 0.24)) ** 2 <= 1.0
        alpha = np.where(inner & (diff > 6.0), np.maximum(alpha, 0.95), alpha)

    rgba = np.dstack([arr, np.clip(alpha * 255.0, 0, 255)]).astype(np.uint8)
    im = Image.fromarray(rgba, "RGBA")
    return im.convert("RGBa").resize((CELL_W, CELL_H), Image.Resampling.LANCZOS).convert("RGBA")


def main() -> None:
    os.makedirs(os.path.dirname(OUT_ATLAS_PNG), exist_ok=True)
    anchor = Image.open(ANCHOR_PATH).convert("RGB")
    anchor_arr = np.array(anchor, dtype=np.float32)
    sheet = Image.open(EXPR_PATH).convert("RGB")
    cw, ch = sheet.width // 4, sheet.height // 2

    def get_head(col: int, row: int) -> Image.Image:
        return sheet.crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch))

    # Measure exact anchor eye geometry inside ANCHOR_EYE_BOX
    (alx, aly), (arx, ary) = find_eye_centers(anchor_arr, 435, 555, 275, 410, 485, 620)
    anchor_eye_sep = arx - alx  # ~230 px
    anchor_eye_y = 0.5 * (aly + ary) + 22.0  # iris center (~492)
    ax0, ay0, ax1, ay1 = ANCHOR_EYE_BOX
    anchor_bw = ax1 - ax0
    anchor_bh = ay1 - ay0
    # Normalized position of anchor iris center inside ANCHOR_EYE_BOX
    rel_eye_y = (anchor_eye_y - ay0) / anchor_bh
    anchor_scale = anchor_eye_sep / 122.0  # expressions.png eye sep is ~122px

    # Measure expression sheet neutral eye separation so all expression cells match anchor scale 1:1
    expr_neutral = np.array(get_head(0, 0), dtype=np.float32)
    (nlx, nly), (nrx, nry) = find_eye_centers(expr_neutral, 212, 272, 85, 168, 176, 265)
    expr_eye_sep = nrx - nlx
    expr_crop_w = int(round(anchor_bw * (expr_eye_sep / anchor_eye_sep)))
    expr_crop_h = expr_crop_w // 2

    atlas = Image.new("RGBA", (ATLAS_W, ATLAS_H), (0, 0, 0, 0))
    skin_preview = Image.new("RGBA", (ATLAS_W, ATLAS_H), (249, 232, 224, 255))
    cells = {}

    for name, col, row in LAYOUT:
        if name == "eye-neutral":
            crop = anchor.crop(ANCHOR_EYE_BOX)
            im = extract_eyes_from_crop(
                crop,
                alx - ax0,
                anchor_eye_y - ay0,
                arx - ax0,
                anchor_eye_y - ay0,
                anchor_scale,
                name,
            )
        elif name.startswith("eye-"):
            sc, sr = EYE_SRC[name]
            head = get_head(sc, sr)
            h_arr = np.array(head, dtype=np.float32)
            (lx, ly), (rx, ry) = find_eye_centers(h_arr, 212, 272, 85, 168, 176, 265)
            mid_x = 0.5 * (lx + rx)
            y_shift = 12.0 if name in ("eye-surprised", "eye-worried") else 4.0
            mid_y = 0.5 * (ly + ry) + y_shift
            x0 = int(round(mid_x - expr_crop_w * 0.5))
            y0 = int(round(mid_y - expr_crop_h * rel_eye_y))
            crop = head.crop((x0, y0, x0 + expr_crop_w, y0 + expr_crop_h))
            im = extract_eyes_from_crop(crop, lx - x0, mid_y - y0, rx - x0, mid_y - y0, 1.0, name)
        elif name == "mouth-smile":
            mx0, my0, mx1, my1 = ANCHOR_MOUTH_BOX
            skin = np.median(anchor_arr[570:605, 385:415, :].reshape(-1, 3), axis=0)
            crop = anchor.crop(ANCHOR_MOUTH_BOX)
            im = extract_mouth_from_crop(crop, skin, name)
        else:
            sc, sr = MOUTH_SRC[name]
            head = get_head(sc, sr)
            h_arr = np.array(head, dtype=np.float32)
            skin = np.median(h_arr[282:296, 130:148, :].reshape(-1, 3), axis=0)
            sub = h_arr[286:316, 150:202, :]
            d_sub = np.linalg.norm(sub - skin[None, None, :], axis=2)
            ys, xs = np.where(d_sub > 18.0)
            if len(xs) > 4:
                mx = 150.0 + float(np.median(xs))
                my = 286.0 + float(np.median(ys))
            else:
                mx, my = 176.0, 298.0
            mw = int(round((ANCHOR_MOUTH_BOX[2] - ANCHOR_MOUTH_BOX[0]) * (expr_eye_sep / anchor_eye_sep)))
            mh = mw // 2
            x0 = int(round(mx - mw * 0.5))
            y0 = int(round(my - mh * 0.5))
            crop = head.crop((x0, y0, x0 + mw, y0 + mh))
            im = extract_mouth_from_crop(crop, skin, name)

        px = col * CELL_W
        py = row * CELL_H
        atlas.paste(im, (px, py))
        skin_preview.alpha_composite(im, (px, py))

        u = px / ATLAS_W
        w = CELL_W / ATLAS_W
        h = CELL_H / ATLAS_H
        v_flip_y_true = 1.0 - (py + CELL_H) / ATLAS_H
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
    skin_preview.convert("RGB").save(DEBUG_PREVIEW_PNG)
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

    print(f"Packed {len(cells)} cells into {OUT_ATLAS_PNG} (eye sep anchor={anchor_eye_sep:.1f}, expr={expr_eye_sep:.1f})")


if __name__ == "__main__":
    main()
