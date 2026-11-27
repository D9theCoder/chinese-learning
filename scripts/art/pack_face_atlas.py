"""Pack Ge-chan's 4x4 animated face atlas with skin-free, anti-aliased eye & mouth sprites.

Extracts `eye-neutral` and `mouth-smile` directly from `front-anchor.png` and
`eye-blink`, `eye-happy`, `eye-surprised`, `eye-worried`, `mouth-open`, `mouth-o`,
and `mouth-worried` from `expressions.png`, auto-scaled and centroid-locked to
`front-anchor.png`'s exact eye and mouth boxes.

Every eye and mouth cell isolates strictly the ocular / lip features (lashes,
sclera, emerald iris, specular highlights, glistening tears, lips/teeth) with
zero source-skin patches, smooth ~1px anti-aliased feathered alpha, and boundary
color decontamination. Natural rosy cheek blush stays on `head_base`.

Outputs:
  - public/world/models/ge-chan-face-atlas.png  (1024x512 RGBA, 4x4 grid of 256x128 cells)
  - public/world/models/ge-chan-face-atlas.json (UV metadata for three.js)

Run:
    python3 scripts/art/pack_face_atlas.py
"""

from collections import deque
import json
import os
import numpy as np
from PIL import Image, ImageFilter

ANCHOR_PATH = "/home/kevin/coding/express-art-inbox/ge-chan/chibi-views/front-anchor.png"
EXPR_PATH = "/home/kevin/coding/express-art-inbox/ge-chan/chibi-views/expressions.png"
OUT_ATLAS_PNG = "public/world/models/ge-chan-face-atlas.png"
OUT_ATLAS_JSON = "public/world/models/ge-chan-face-atlas.json"
DEBUG_PREVIEW_DARK = "/home/kevin/coding/express-art-inbox/ge-chan/chibi-views/face-atlas-on-dark.png"
DEBUG_PREVIEW_SKIN = "/home/kevin/coding/express-art-inbox/ge-chan/chibi-views/face-atlas-on-skin.png"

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


def fill_holes(mask: np.ndarray) -> np.ndarray:
    """Fill interior holes in a 2D boolean mask via border flood-fill."""
    h, w = mask.shape
    outside = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        if not mask[0, x]:
            outside[0, x] = True
            q.append((x, 0))
        if not mask[h - 1, x]:
            outside[h - 1, x] = True
            q.append((x, h - 1))
    for y in range(h):
        if not mask[y, 0] and not outside[y, 0]:
            outside[y, 0] = True
            q.append((0, y))
        if not mask[y, w - 1] and not outside[y, w - 1]:
            outside[y, w - 1] = True
            q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not outside[ny, nx] and not mask[ny, nx]:
                outside[ny, nx] = True
                q.append((nx, ny))
    return ~outside


def connected_from_seeds(mask: np.ndarray, seeds: np.ndarray) -> np.ndarray:
    """Keep strictly 4-connected components of `mask` touched by `seeds`."""
    h, w = mask.shape
    out = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    ys, xs = np.where(mask & seeds)
    for y, x in zip(ys.tolist(), xs.tolist()):
        out[y, x] = True
        q.append((x, y))
    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and mask[ny, nx] and not out[ny, nx]:
                out[ny, nx] = True
                q.append((nx, ny))
    return out


def find_eye_centers(arr: np.ndarray, y0: int, y1: int, lx0: int, lx1: int, rx0: int, rx1: int):
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    dark = (r < 95) & (g < 95) & (b < 125)

    def center(x0: int, x1: int):
        ys, xs = np.where(dark[y0:y1, x0:x1])
        if len(xs) == 0:
            return ((x0 + x1) * 0.5, (y0 + y1) * 0.5)
        return (x0 + float(np.median(xs)), y0 + float(np.median(ys)))

    return center(lx0, lx1), center(rx0, rx1)


def feather_and_decontaminate(
    rgb: np.ndarray,
    hard_mask: np.ndarray,
    skin_bg: np.ndarray,
    scale: float,
    extra_soft: np.ndarray | None = None,
) -> np.ndarray:
    """Build smooth ~1px anti-aliased alpha around `hard_mask` and strip peach skin fringe."""
    blur_r = max(0.75, 0.85 * scale)
    # 1px eroded core stays 100% solid; boundary feathers smoothly over ~1px
    k = 3
    eroded = np.array(Image.fromarray((hard_mask.astype(np.uint8) * 255)).filter(ImageFilter.MinFilter(k))) > 128
    dilated = np.array(Image.fromarray((hard_mask.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(k))) > 128
    soft = np.array(
        Image.fromarray((hard_mask.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(blur_r)),
        dtype=np.float32,
    ) / 255.0

    # Smooth continuous alpha: 1.0 inside core, smoothly feathered on boundary ring, 0.0 outside dilated halo
    alpha = np.where(eroded, 1.0, np.where(dilated, soft, soft * 0.5))
    alpha = np.where(alpha < 0.03, 0.0, alpha)
    if extra_soft is not None:
        alpha = np.maximum(alpha, extra_soft)

    # Decontaminate semi-transparent edge pixels against local peach skin so zero pale halo leaks
    out_rgb = rgb.copy()
    fringe = (alpha > 0.02) & (alpha < 0.96)
    a_safe = np.maximum(alpha[fringe], 0.28)[:, None]
    out_rgb[fringe] = np.clip((rgb[fringe] - (1.0 - a_safe) * skin_bg[fringe]) / a_safe, 0.0, 255.0)
    return np.dstack([out_rgb, np.clip(alpha * 255.0, 0.0, 255.0)]).astype(np.uint8)


def extract_closed_eye_cell(
    crop_rgb: Image.Image,
    elx: float,
    ely: float,
    erx: float,
    ery: float,
    scale: float,
    name: str,
) -> Image.Image:
    """Extract strictly dark navy closed eyelashes with anti-aliased alpha and zero source skin."""
    arr = np.array(crop_rgb, dtype=np.float32)
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w]
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    # Local clean skin color (sample from the clean nose-bridge between the closed eyes)
    cx_i = int(round(0.5 * (elx + erx)))
    cy_i = int(round(0.5 * (ely + ery)))
    skin_patch = arr[max(0, cy_i - 8):min(h, cy_i + 16), max(0, cx_i - 10):min(w, cx_i + 10), :]
    skin = np.median(skin_patch.reshape(-1, 3), axis=0)
    skin_bg = np.broadcast_to(skin[None, None, :], arr.shape)

    # Restrict search strictly to tight left & right lash ovals (excludes bangs and outer cheek shadow)
    ov_l = ((xx - elx) / (33.0 * scale)) ** 2 + ((yy - ely) / (15.5 * scale)) ** 2 <= 1.0
    ov_r = ((xx - erx) / (33.0 * scale)) ** 2 + ((yy - ery) / (15.5 * scale)) ** 2 <= 1.0
    in_ov = ov_l | ov_r

    # Exclude greenish mint hair tips if any touch the top edge
    is_mint = (g > r + 2.5) & (g > 148.0) & (r > 120.0)
    mint_dil = np.array(Image.fromarray((is_mint.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(5))) > 128

    # Closed lashes are deep indigo/navy (luma < 155, cool/neutral chroma), whereas skin is > 188
    lash_seed = in_ov & (~mint_dil) & (luma < 125.0)
    lash_cand = in_ov & (~mint_dil) & (luma < 176.0) & ((r - b) < 12.0)
    lash_mask = connected_from_seeds(lash_cand, lash_seed)

    # Smooth anti-aliased alpha driven by pixel darkness relative to skin inside a 2px lash halo
    lash_halo = np.array(Image.fromarray((lash_mask.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(5))) > 128
    dark_alpha = np.clip((186.0 - luma) / 56.0, 0.0, 1.0) * lash_halo.astype(np.float32)
    mask_blur = np.array(
        Image.fromarray((lash_mask.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.85 * scale)),
        dtype=np.float32,
    ) / 255.0
    alpha = np.where(lash_mask, np.maximum(dark_alpha, mask_blur), dark_alpha * 0.85)
    alpha = np.where(mint_dil, 0.0, alpha)
    alpha = np.where(alpha < 0.03, 0.0, alpha)

    # Decontaminate lash fringe against peach skin so lashes stay pure navy on every skin tone
    out_rgb = arr.copy()
    fringe = (alpha > 0.02) & (alpha < 0.96)
    a_safe = np.maximum(alpha[fringe], 0.25)[:, None]
    out_rgb[fringe] = np.clip((arr[fringe] - (1.0 - a_safe) * skin_bg[fringe]) / a_safe, 0.0, 255.0)

    # For eye-happy, add a pure synthetic soft Gaussian rose cheer glow (ZERO source skin!)
    if name == "eye-happy":
        g_l = np.exp(-0.5 * (((xx - (elx - 1.5 * scale)) / (13.0 * scale)) ** 2 + ((yy - (ely + 25.0 * scale)) / (6.8 * scale)) ** 2))
        g_r = np.exp(-0.5 * (((xx - (erx + 1.5 * scale)) / (13.0 * scale)) ** 2 + ((yy - (ery + 25.0 * scale)) / (6.8 * scale)) ** 2))
        glow_a = np.maximum(g_l, g_r) * 0.28
        glow_rgb = np.array([244.0, 132.0, 150.0], dtype=np.float32)[None, None, :]
        # Composite glow cleanly beneath the navy lashes
        out_a = alpha + glow_a * (1.0 - alpha)
        safe_out = np.maximum(out_a, 1e-4)
        out_rgb = (out_rgb * alpha[:, :, None] + glow_rgb * (glow_a * (1.0 - alpha))[:, :, None]) / safe_out[:, :, None]
        alpha = out_a

    rgba = np.dstack([np.clip(out_rgb, 0.0, 255.0), np.clip(alpha * 255.0, 0.0, 255.0)]).astype(np.uint8)
    im = Image.fromarray(rgba, "RGBA")
    return im.convert("RGBa").resize((CELL_W, CELL_H), Image.Resampling.LANCZOS).convert("RGBA")


def extract_open_eye_cell(
    crop_rgb: Image.Image,
    elx: float,
    ely: float,
    erx: float,
    ery: float,
    scale: float,
    name: str,
) -> Image.Image:
    """Extract strictly lashes, sclera, iris, highlights, and tears — zero source skin."""
    arr = np.array(crop_rgb, dtype=np.float32)
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w]
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    cx_i = int(round(0.5 * (elx + erx)))
    cy_i = int(round(0.5 * (ely + ery)))
    pad_x = max(8, int(round(10 * scale)))
    skin_patch = arr[max(0, cy_i - 8):min(h, cy_i + 18), max(0, cx_i - pad_x):min(w, cx_i + pad_x), :]
    skin = np.median(skin_patch.reshape(-1, 3), axis=0)
    skin_bg = np.broadcast_to(skin[None, None, :], arr.shape)

    # Tight search ellipses around each eyeball (includes outer lash flicks & lower glistening tears)
    ov_l = ((xx - elx) / (34.0 * scale)) ** 2 + ((yy - (ely + 1.0 * scale)) / (28.0 * scale)) ** 2 <= 1.0
    ov_r = ((xx - erx) / (34.0 * scale)) ** 2 + ((yy - (ery + 1.0 * scale)) / (28.0 * scale)) ** 2 <= 1.0
    in_ov = ov_l | ov_r

    # Inner eyeball ellipse (excludes upper bangs & outer skin)
    ball_l = ((xx - elx) / (26.5 * scale)) ** 2 + ((yy - (ely + 2.5 * scale)) / (23.5 * scale)) ** 2 <= 1.0
    ball_r = ((xx - erx) / (26.5 * scale)) ** 2 + ((yy - (ery + 2.5 * scale)) / (23.5 * scale)) ** 2 <= 1.0
    in_ball = ball_l | ball_r

    # Mint bangs & sage hair outline outside the eyeball (greenish g > r + 3, NEVER bluish navy lashes b >= g + 3!)
    is_mint_hair = (g > r + 3.0) & (g > 115.0) & (r < 228.0) & (b < g + 2.0) & (~in_ball)
    mint_dil = (
        np.array(Image.fromarray((is_mint_hair.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(5))) > 128
    ) & (~in_ball) & (b < g + 4.0) & (~((r > 235.0) & (g > 235.0) & (b > 235.0)))

    # Classify STRICT ocular features (warm peach skin ALWAYS has r - b >= 14 and luma > 165!)
    # 1. Deep navy lashes & lower corner lash flicks
    is_lash = in_ov & (~mint_dil) & (luma < 154.0) & ((r - b) < 12.0)
    # 2. Emerald iris & pupil inside eyeball
    is_iris = in_ball & ((g >= r - 2.0) | (luma < 148.0))
    # 3. Cool white sclera, glossy highlights & glistening lower tears (strictly non-peach: r - b < 11.0!)
    tear_band = in_ov & (yy >= ely - 18.0 * scale) & (yy <= ely + 24.0 * scale)
    is_sclera_tear = tear_band & (~mint_dil) & ((r - b) < 11.2) & (luma > 175.0) & ((g - r) < 12.0)

    # Combine ocular features and keep ONLY components connected to the true lash/iris core
    eye_raw = is_lash | is_iris | is_sclera_tear
    # Also include tiny lower corner lash dots within 5px of the eyeball
    core_seeds = (luma < 120.0) & in_ov & (~mint_dil)
    eye_mask = connected_from_seeds(eye_raw, core_seeds)
    # Fill tiny interior holes (specular dots / sclera pockets inside each eyeball)
    eye_mask = fill_holes(eye_mask)
    # Preserve crisp standalone tiny lower-outer lash specks (e.g. two cute corner dots on front-anchor!)
    lower_lash_dots = in_ov & (~mint_dil) & (yy > ely + 12.0 * scale) & (luma < 125.0) & ((r - b) < 10.0)
    eye_mask = eye_mask | lower_lash_dots

    # Remove any stray single-pixel mint hair specks
    eye_mask &= ~mint_dil

    # Smooth ~1px anti-aliased alpha + peach-fringe decontamination
    rgba = feather_and_decontaminate(arr, eye_mask, skin_bg, scale)

    # Fade outer 4px crop border cleanly to 0
    edge_x = np.minimum(xx, w - 1 - xx) / (4.0 * scale)
    edge_y = np.minimum(yy, h - 1 - yy) / (4.0 * scale)
    edge = np.clip(np.minimum(edge_x, edge_y), 0.0, 1.0)
    rgba[:, :, 3] = np.clip(rgba[:, :, 3].astype(np.float32) * edge, 0.0, 255.0).astype(np.uint8)

    im = Image.fromarray(rgba, "RGBA")
    return im.convert("RGBa").resize((CELL_W, CELL_H), Image.Resampling.LANCZOS).convert("RGBA")


def extract_mouth_cell(crop_rgb: Image.Image, scale: float, name: str) -> Image.Image:
    """Extract strictly mouth line / open interior / teeth with smooth anti-aliased alpha and zero chin smudge."""
    arr = np.array(crop_rgb, dtype=np.float32)
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w]
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    # Sample local surrounding chin/cheek skin from the 4px perimeter ring of this mouth crop
    perim = np.concatenate([
        arr[:4, :, :].reshape(-1, 3),
        arr[-4:, :, :].reshape(-1, 3),
        arr[:, :6, :].reshape(-1, 3),
        arr[:, -6:, :].reshape(-1, 3),
    ], axis=0)
    skin = np.median(perim, axis=0)
    skin_luma = 0.299 * skin[0] + 0.587 * skin[1] + 0.114 * skin[2]
    skin_rg = skin[0] - skin[1]
    skin_bg = np.broadcast_to(skin[None, None, :], arr.shape)

    # Tight oval around mouth (excludes nose dot above and chin shadow below)
    if name in ("mouth-open", "mouth-o"):
        in_ov = ((xx - w * 0.5) / (w * 0.27)) ** 2 + ((yy - h * 0.49) / (h * 0.34)) ** 2 <= 1.0
        # Lip outline + dark/pink mouth interior
        diff = np.linalg.norm(arr - skin[None, None, :], axis=2)
        dark_or_pink = (luma < skin_luma - 24.0) | (((r - g) > skin_rg + 10.0) & (diff > 20.0))
        seed = in_ov & (luma < skin_luma - 42.0)
        mouth_mask = connected_from_seeds(in_ov & dark_or_pink, seed)
        # Fill enclosed bright white upper teeth inside the lip outline!
        mouth_mask = fill_holes(mouth_mask)
        rgba = feather_and_decontaminate(arr, mouth_mask, skin_bg, scale)
    else:
        # Thin delicate mouth line (`mouth-smile`, `mouth-worried`): smooth darkness/rose ramp strictly on the line
        ov_d = np.sqrt(((xx - w * 0.5) / (w * 0.28)) ** 2 + ((yy - h * 0.48) / (h * 0.19)) ** 2)
        ov_w = np.clip((1.15 - ov_d) / 0.30, 0.0, 1.0)
        # Mouth line is visibly darker AND warmer-rose than the surrounding smooth peach skin
        darkness = skin_luma - luma
        warmth = (r - g) - skin_rg
        score = darkness + np.maximum(0.0, warmth) * 0.65
        thresh = 10.0 if name == "mouth-smile" else 14.0
        ramp = 14.0 if name == "mouth-smile" else 16.0
        alpha = np.clip((score - thresh) / ramp, 0.0, 1.0) * ov_w
        alpha = np.where(alpha < 0.04, 0.0, alpha)

        out_rgb = arr.copy()
        fringe = (alpha > 0.02) & (alpha < 0.96)
        a_safe = np.maximum(alpha[fringe], 0.25)[:, None]
        out_rgb[fringe] = np.clip((arr[fringe] - (1.0 - a_safe) * skin_bg[fringe]) / a_safe, 0.0, 255.0)
        rgba = np.dstack([np.clip(out_rgb, 0.0, 255.0), np.clip(alpha * 255.0, 0.0, 255.0)]).astype(np.uint8)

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

    (alx, aly), (arx, ary) = find_eye_centers(anchor_arr, 435, 555, 275, 410, 485, 620)
    anchor_eye_sep = arx - alx
    anchor_eye_y = 0.5 * (aly + ary) + 22.0
    ax0, ay0, ax1, ay1 = ANCHOR_EYE_BOX
    anchor_bw = ax1 - ax0
    anchor_bh = ay1 - ay0
    rel_eye_y = (anchor_eye_y - ay0) / anchor_bh

    expr_neutral = np.array(get_head(0, 0), dtype=np.float32)
    (nlx, nly), (nrx, nry) = find_eye_centers(expr_neutral, 212, 272, 85, 168, 176, 265)
    expr_eye_sep = nrx - nlx
    anchor_scale = anchor_eye_sep / expr_eye_sep
    expr_crop_w = int(round(anchor_bw * (expr_eye_sep / anchor_eye_sep)))
    expr_crop_h = expr_crop_w // 2

    atlas = Image.new("RGBA", (ATLAS_W, ATLAS_H), (0, 0, 0, 0))
    dark_preview = Image.new("RGBA", (ATLAS_W, ATLAS_H), (20, 28, 46, 255))
    skin_preview = Image.new("RGBA", (ATLAS_W, ATLAS_H), (249, 232, 224, 255))
    cells = {}

    for name, col, row in LAYOUT:
        if name == "eye-neutral":
            crop = anchor.crop(ANCHOR_EYE_BOX)
            im = extract_open_eye_cell(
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
            if name in ("eye-blink", "eye-happy"):
                im = extract_closed_eye_cell(crop, lx - x0, (ly + 1.0) - y0, rx - x0, (ry + 1.0) - y0, 1.0, name)
            else:
                im = extract_open_eye_cell(crop, lx - x0, mid_y - y0, rx - x0, mid_y - y0, 1.0, name)
        elif name == "mouth-smile":
            crop = anchor.crop(ANCHOR_MOUTH_BOX)
            im = extract_mouth_cell(crop, anchor_scale, name)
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
            im = extract_mouth_cell(crop, 1.0, name)

        px = col * CELL_W
        py = row * CELL_H
        atlas.paste(im, (px, py))
        dark_preview.alpha_composite(im, (px, py))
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
    dark_preview.convert("RGB").save(DEBUG_PREVIEW_DARK)
    skin_preview.convert("RGB").save(DEBUG_PREVIEW_SKIN)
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

    print(f"Packed {len(cells)} skin-free cells into {OUT_ATLAS_PNG} (eye sep anchor={anchor_eye_sep:.1f}, expr={expr_eye_sep:.1f})")


if __name__ == "__main__":
    main()
