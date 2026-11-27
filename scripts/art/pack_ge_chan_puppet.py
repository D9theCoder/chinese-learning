"""Segment front-anchor.png into a 2D layered anime-chibi puppet atlas + 4 cast stills.

Builds a crisp Spine/Live2D-style 2D articulated puppet directly from the owner-approved
Honkai-chibi 2D illustration (`front-anchor.png`) and animated expression atlas
(`public/world/models/ge-chan-face-atlas.png`):

  Parts packed into `public/world/cast/ge-chan-puppet.webp` + `.json`:
    - `leg_r`, `leg_l`       : legs + dark green Mary Jane shoes (extended under skirt)
    - `arm_r_brush`, `arm_l` : sleeves + gold cuffs + hands + brush (rounded shoulder plugs)
    - `torso_skirt`          : navy jacket + gold frog buttons + extended white collar + skirt
                               (charm cleanly inpainted out by mirroring left pleats)
    - `charm`                : red lantern-seal charm + gold cord + tassel (pendulum pivot)
    - `sprout_l`, `sprout_r` : green leaf sprouts (extended stems behind crown)
    - `head_base`            : mint bob + clean peach face (baked eyes/mouth painted out)
    - `bangs_front`          : mint front bangs wisps layered cleanly over animated eyes

  Also composites all 4 crisp 2x RGBA WebP cast stills directly from these puppet layers
  so static screens and non-WebGL fallbacks match the live 2D puppet 100%:
    - `public/world/cast/ge-chan-full.webp`         (606x1040)
    - `public/world/cast/ge-chan-bust.webp`         (606x636)
    - `public/world/cast/ge-chan-full-cheer.webp`   (606x1040)
    - `public/world/cast/ge-chan-full-worried.webp` (606x1040)

Run:
    python3 scripts/art/pack_ge_chan_puppet.py
"""

from collections import deque
import datetime
import json
import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ANCHOR_PATH = "/home/kevin/coding/express-art-inbox/ge-chan/chibi-views/front-anchor.png"
FACE_ATLAS_PATH = "public/world/models/ge-chan-face-atlas.png"
FACE_JSON_PATH = "public/world/models/ge-chan-face-atlas.json"

OUT_PUPPET_WEBP = "public/world/cast/ge-chan-puppet.webp"
OUT_PUPPET_JSON = "public/world/cast/ge-chan-puppet.json"
OUT_CAST_DIR = "public/world/cast"
PROV_CAST_DIR = "docs/kanban/active/express-living-worlds-26-11-2026/provenance/cast"
DEBUG_DIR = "/home/kevin/coding/express-art-inbox/ge-chan/puppet-debug"

DATE_STR = datetime.date.today().isoformat()

REF_W = 896
REF_H = 1200
FEET_X = 448.0
FEET_Y = 1144.0
FIG_HEIGHT_PX = 1084.0

ANCHOR_EYE_BOX = (256, 422, 640, 614)
ANCHOR_MOUTH_BOX = (376, 556, 520, 628)


def largest_component(mask: np.ndarray) -> np.ndarray:
    """Keep strictly the largest 4-connected component in a boolean mask."""
    h, w = mask.shape
    visited = np.zeros((h, w), dtype=bool)
    best: list[tuple[int, int]] = []
    ys, xs = np.where(mask)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if visited[sy, sx]:
            continue
        comp: list[tuple[int, int]] = []
        q = deque([(sx, sy)])
        visited[sy, sx] = True
        while q:
            x, y = q.popleft()
            comp.append((x, y))
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if 0 <= nx < w and 0 <= ny < h and not visited[ny, nx] and mask[ny, nx]:
                    visited[ny, nx] = True
                    q.append((nx, ny))
        if len(comp) > len(best):
            best = comp
    out = np.zeros((h, w), dtype=bool)
    for x, y in best:
        out[y, x] = True
    return out


def remove_flat_bg(rgb: np.ndarray) -> np.ndarray:
    """Flood-fill flat studio grey background from image borders with clean alpha feathering."""
    h, w, _ = rgb.shape
    border = np.concatenate([
        rgb[:16, :, :].reshape(-1, 3),
        rgb[-16:, :, :].reshape(-1, 3),
        rgb[:, :16, :].reshape(-1, 3),
        rgb[:, -16:, :].reshape(-1, 3),
    ], axis=0)
    bg = np.median(border, axis=0)
    dist = np.linalg.norm(rgb - bg[None, None, :], axis=2)

    bg_cand = dist < 24.0
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for sx, sy in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        if bg_cand[sy, sx]:
            visited[sy, sx] = True
            q.append((sx, sy))
    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny, nx] and bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((nx, ny))

    chroma = np.max(rgb, axis=2) - np.min(rgb, axis=2)
    inner_bg = (dist < 13.0) & (chroma < 8.5)
    for sx, sy in [(448, 1040), (312, 855), (584, 855), (305, 895), (590, 895)]:
        if inner_bg[sy, sx] and not visited[sy, sx]:
            visited[sy, sx] = True
            q.append((sx, sy))
            while q:
                x, y = q.popleft()
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and not visited[ny, nx] and inner_bg[ny, nx]:
                        visited[ny, nx] = True
                        q.append((nx, ny))

    fg = ~visited
    fg_u8 = (fg.astype(np.uint8) * 255)
    eroded = np.array(Image.fromarray(fg_u8).filter(ImageFilter.MinFilter(3))) > 128
    edge = fg & (~eroded)

    alpha = fg.astype(np.float32)
    alpha[edge] = np.clip((dist[edge] - 10.0) / 22.0, 0.0, 1.0)
    alpha_im = Image.fromarray(np.clip(alpha * 255.0, 0, 255).astype(np.uint8))
    alpha_blur = np.array(alpha_im.filter(ImageFilter.GaussianBlur(0.55)), dtype=np.float32) / 255.0
    alpha = np.where(eroded, 1.0, np.where(visited & (~edge), 0.0, alpha_blur))

    out_rgb = rgb.copy()
    fringe = (alpha > 0.02) & (alpha < 0.96)
    a_safe = np.maximum(alpha[fringe], 0.25)[:, None]
    out_rgb[fringe] = np.clip((rgb[fringe] - (1.0 - a_safe) * bg[None, :]) / a_safe, 0.0, 255.0)

    return np.dstack([out_rgb, np.clip(alpha * 255.0, 0.0, 255.0)]).astype(np.uint8)


def soft_mask_from_bool(mask: np.ndarray, blur: float = 0.7) -> np.ndarray:
    im = Image.fromarray((mask.astype(np.uint8) * 255))
    if blur > 0:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    return np.array(im, dtype=np.float32) / 255.0


def apply_part_mask(rgba: np.ndarray, part_mask: np.ndarray) -> np.ndarray:
    out = rgba.copy()
    out[:, :, 3] = np.clip(rgba[:, :, 3].astype(np.float32) * part_mask, 0.0, 255.0).astype(np.uint8)
    return out


def crop_tight(rgba: np.ndarray, pad: int = 4) -> tuple[Image.Image, tuple[int, int, int, int]]:
    ys, xs = np.where(rgba[:, :, 3] > 2)
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(rgba.shape[1], int(xs.max()) + 1 + pad)
    y1 = min(rgba.shape[0], int(ys.max()) + 1 + pad)
    return Image.fromarray(rgba[y0:y1, x0:x1], "RGBA"), (x0, y0, x1, y1)


def segment_all_parts(rgba: np.ndarray) -> dict[str, tuple[Image.Image, tuple[int, int, int, int], tuple[float, float]]]:
    """Segment the cutout front-anchor into 10 clean, inpainted articulated puppet parts."""
    h, w, _ = rgba.shape
    yy, xx = np.mgrid[0:h, 0:w]
    rgb = rgba[:, :, :3].astype(np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    fg = rgba[:, :, 3] > 16
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    # ------------------------------------------------------------------
    # 1. Leaf sprouts — strictly leaf pixels (never notch the smooth mint crown!)
    # ------------------------------------------------------------------
    # Leaves sit in y < 252 and are darker olive/leaf green than pastel mint hair (luma < 186).
    # Morphologically close leaf_dark (5px) to include thin pale leaf veins without touching the mint crown!
    leaf_dark = fg & (yy < 252) & (g > r + 14.0) & (luma < 186.0)
    leaf_closed = (
        np.array(
            Image.fromarray((leaf_dark.astype(np.uint8) * 255))
            .filter(ImageFilter.MaxFilter(7))
            .filter(ImageFilter.MinFilter(7))
        ) > 128
    )
    sprout_cand = fg & (yy < 252) & (leaf_dark | (leaf_closed & (luma < 222.0)))
    sprout_l_raw = largest_component(sprout_cand & (xx < 320))
    sprout_r_raw = largest_component(sprout_cand & (xx > 576))

    sprout_l_rgba = apply_part_mask(rgba, soft_mask_from_bool(sprout_l_raw, 0.6))
    sprout_r_rgba = apply_part_mask(rgba, soft_mask_from_bool(sprout_r_raw, 0.6))
    # Tuck a small matching stem stub 14px behind the crown so rotating sprouts never detach
    sl_bg = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(sl_bg).polygon([(256, 206), (294, 192), (316, 232), (282, 246)], fill=(120, 166, 132, 255))
    sl_bg.alpha_composite(Image.fromarray(sprout_l_rgba, "RGBA"))
    sprout_l_rgba = np.array(sl_bg)

    sr_bg = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(sr_bg).polygon([(640, 206), (602, 192), (580, 232), (614, 246)], fill=(120, 166, 132, 255))
    sr_bg.alpha_composite(Image.fromarray(sprout_r_rgba, "RGBA"))
    sprout_r_rgba = np.array(sr_bg)

    # ------------------------------------------------------------------
    # 2. Head mask (smooth full mint crown + bob + chin, zero crown notches!)
    # ------------------------------------------------------------------
    is_navy = (b > r + 10.0) & (r < 95.0) & (g < 110.0)
    is_gold = (r > b + 35.0) & (g > b + 20.0) & (r > 130.0)
    chin_curve = 640.0 + np.clip((np.abs(xx - 448.0) - 52.0) / 88.0, 0.0, 1.0) * 32.0
    head_raw = fg & (yy <= chin_curve) & (~sprout_l_raw) & (~sprout_r_raw)
    head_raw &= ~((yy > 626) & (is_navy | is_gold))
    head_raw &= ~((yy > 635) & (np.abs(xx - 448.0) < 60.0))
    head_raw = largest_component(head_raw)

    head_rgba = apply_part_mask(rgba, soft_mask_from_bool(head_raw, 0.7))

    # Crisp mint bangs + side-cheek framing curls overlay over the entire eye/blush box (y=385..614)
    # so eyes & cheek blush ALWAYS sit naturally behind the mint bangs and side hair strands!
    eye_l_excl = ((xx - 333.0) / 76.0) ** 2 + ((yy - 500.0) / 64.0) ** 2 <= 1.0
    eye_r_excl = ((xx - 563.0) / 76.0) ** 2 + ((yy - 500.0) / 64.0) ** 2 <= 1.0
    is_mint_hair = (g > r + 3.0) & (g > 148.0) & (r > 118.0) & (~eye_l_excl) & (~eye_r_excl)
    # Also include the subtle dark-sage hair outline pixels strictly adjacent to mint hair
    mint_dil = np.array(Image.fromarray((is_mint_hair.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(5))) > 128
    hair_edge = mint_dil & (~eye_l_excl) & (~eye_r_excl) & (luma < 205.0) & ((r - g) < 12.0)
    bangs_raw = head_raw & (is_mint_hair | hair_edge) & (yy >= 385) & (yy <= 618) & (xx >= 240) & (xx <= 656)
    bangs_rgba = apply_part_mask(rgba, soft_mask_from_bool(bangs_raw, 0.7))

    # Harmonic (Laplace) inpaint strictly the baked eyes and mouth on head_base,
    # keeping natural face lighting, subtle eyelid shading, and rosy cheek blush 100% intact!
    head_clean = head_rgba.copy()
    hc_rgb = head_clean[:, :, :3].astype(np.float32)

    # Identify strictly ocular pixels (navy lashes, green iris, cool white sclera) inside each eye oval
    # plus a clean margin (covering outer lash corner shadows too), and strictly the thin smile line
    ov_l = ((xx - 333.0) / 80.0) ** 2 + ((yy - 498.0) / 60.0) ** 2 <= 1.0
    ov_r = ((xx - 563.0) / 80.0) ** 2 + ((yy - 498.0) / 60.0) ** 2 <= 1.0
    in_eye_ov = (ov_l | ov_r) & (~is_mint_hair)
    is_eye_px = in_eye_ov & ((luma < 178.0) | ((r - b) < 13.5) | (g >= r))
    # Dilate eye mask 6px to cover anti-aliased lash fringe & outer lash shadow, strictly inside face skin
    eye_inpaint = (
        np.array(Image.fromarray((is_eye_px.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(13))) > 128
    ) & (~is_mint_hair) & head_raw
    # Tight mouth-only inpaint oval
    mouth_inpaint = ((((xx - 448.0) / 34.0) ** 2 + ((yy - 591.0) / 14.0) ** 2) <= 1.0) & head_raw
    hole = eye_inpaint | mouth_inpaint

    # Initialize hole with local skin median, then run harmonic Laplace relaxation from surrounding skin
    nose_skin = np.median(rgb[490:545, 425:471, :].reshape(-1, 3), axis=0)
    work = hc_rgb.copy()
    work[hole] = nose_skin
    # Restrict relaxation to tight face bbox (y=420..625, x=240..660) so 180 iterations run in <0.15s
    y0_i, y1_i, x0_i, x1_i = 420, 625, 240, 660
    sub = work[y0_i:y1_i, x0_i:x1_i, :]
    sub_hole = hole[y0_i:y1_i, x0_i:x1_i]
    # Treat mint hair & outside head as Neumann boundary (copy nearest skin) so green hair never bleeds into skin!
    valid_skin = head_raw[y0_i:y1_i, x0_i:x1_i] & (~is_mint_hair[y0_i:y1_i, x0_i:x1_i]) & (~hair_edge[y0_i:y1_i, x0_i:x1_i])
    boundary_fill = sub.copy()
    boundary_fill[~valid_skin] = nose_skin
    for _ in range(220):
        avg = (
            np.roll(boundary_fill, 1, axis=0)
            + np.roll(boundary_fill, -1, axis=0)
            + np.roll(boundary_fill, 1, axis=1)
            + np.roll(boundary_fill, -1, axis=1)
        ) * 0.25
        boundary_fill[sub_hole] = avg[sub_hole]
    # Feather the inpainted skin patch 2.5px into the surrounding natural face shading
    hole_soft = soft_mask_from_bool(sub_hole, 2.2)
    hc_rgb[y0_i:y1_i, x0_i:x1_i, :] = (
        hc_rgb[y0_i:y1_i, x0_i:x1_i, :] * (1.0 - hole_soft[:, :, None])
        + boundary_fill * hole_soft[:, :, None]
    )
    head_clean[:, :, :3] = np.clip(hc_rgb, 0.0, 255.0).astype(np.uint8)

    # ------------------------------------------------------------------
    # 3. Arms — clean sleeve+cuff+hand(+brush), strictly largest component (zero skirt slivers!)
    # ------------------------------------------------------------------
    def seam_x_left(y_arr):
        t1 = np.clip((y_arr - 666.0) / (772.0 - 666.0), 0.0, 1.0)
        x_up = 368.0 - 20.0 * t1
        t2 = np.clip((y_arr - 772.0) / (860.0 - 772.0), 0.0, 1.0)
        x_dn = 348.0 - 52.0 * t2  # angles sharply away from white skirt hem!
        return np.where(y_arr <= 772.0, x_up, x_dn)

    def seam_x_right(y_arr):
        t1 = np.clip((y_arr - 666.0) / (772.0 - 666.0), 0.0, 1.0)
        x_up = 528.0 + 20.0 * t1
        t2 = np.clip((y_arr - 772.0) / (860.0 - 772.0), 0.0, 1.0)
        x_dn = 548.0 + 52.0 * t2
        return np.where(y_arr <= 772.0, x_up, x_dn)

    body_fg = fg & (~head_raw) & (~sprout_l_raw) & (~sprout_r_raw)
    arm_r_raw = largest_component(body_fg & (yy >= 654) & (yy <= 920) & (xx < seam_x_left(yy) + 1.0))
    arm_l_raw = largest_component(body_fg & (yy >= 654) & (yy <= 900) & (xx > seam_x_right(yy) - 1.0))

    navy_col = tuple(int(round(v)) for v in np.median(rgb[(yy > 685) & (yy < 755) & (xx > 375) & (xx < 415)], axis=0))
    arm_r_rgba = apply_part_mask(rgba, soft_mask_from_bool(arm_r_raw, 0.7))
    arm_l_rgba = apply_part_mask(rgba, soft_mask_from_bool(arm_l_raw, 0.7))

    # Tight circular shoulder plug centered right on the pivot (368, 704) / (528, 704) r=34px
    ar_bg = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(ar_bg).ellipse([334, 670, 402, 738], fill=(*navy_col, 255))
    ar_bg.alpha_composite(Image.fromarray(arm_r_rgba, "RGBA"))
    arm_r_rgba = np.array(ar_bg)

    al_bg = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(al_bg).ellipse([494, 670, 562, 738], fill=(*navy_col, 255))
    al_bg.alpha_composite(Image.fromarray(arm_l_rgba, "RGBA"))
    arm_l_rgba = np.array(al_bg)

    # ------------------------------------------------------------------
    # 4. Red seal charm — strictly largest connected red-charm component (zero leg skin!)
    # ------------------------------------------------------------------
    is_red_charm = (
        ((r > g + 34.0) & (r > b + 34.0))
        | ((r > 135.0) & (g > 95.0) & (b < 85.0) & (yy > 880) & (yy < 935))
    )
    charm_box = (xx >= 518) & (xx <= 582) & (yy >= 826) & (yy <= 974)
    charm_core = largest_component(body_fg & charm_box & is_red_charm)
    charm_dil = np.array(Image.fromarray((charm_core.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(5))) > 128
    # Intersect with non-peach pixels below skirt hem so thigh skin is NEVER included
    is_peach_skin = (r > 200.0) & (g > 175.0) & (b > 170.0) & (yy > 950)
    charm_raw = largest_component(body_fg & charm_box & charm_dil & (~is_peach_skin))
    charm_rgba = apply_part_mask(rgba, soft_mask_from_bool(charm_raw, 0.6))

    # ------------------------------------------------------------------
    # 5. Legs — strictly below white skirt hem (y >= 958), extended cleanly up to y=920
    # ------------------------------------------------------------------
    leg_r_raw = largest_component(body_fg & (yy >= 958) & (xx < 448) & (~charm_raw))
    leg_l_raw = largest_component(body_fg & (yy >= 958) & (xx >= 448) & (~charm_raw))
    leg_r_rgba = apply_part_mask(rgba, soft_mask_from_bool(leg_r_raw, 0.7))
    leg_l_rgba = apply_part_mask(rgba, soft_mask_from_bool(leg_l_raw, 0.7))

    for leg_rgba, x_min, x_max in [(leg_r_rgba, 336, 444), (leg_l_rgba, 452, 560)]:
        ref_row = leg_rgba[968, x_min:x_max, :].copy()
        for ry in range(920, 968):
            fill_mask = leg_rgba[ry, x_min:x_max, 3] < 240
            leg_rgba[ry, x_min:x_max, :][fill_mask] = ref_row[fill_mask]

    # ------------------------------------------------------------------
    # 6. Torso + pleated skirt (zero shoulder hair specks, charm inpainted from left skirt)
    # ------------------------------------------------------------------
    skirt_hem_y = 950.0 + np.clip(1.0 - np.abs(xx - 448.0) / 165.0, 0.0, 1.0) * 8.0
    is_skirt_white = (b > 175.0) & (g > 180.0) & (r < 245.0)
    # Strip any tiny mint-hair specks on jacket top AND any outer sleeve cuff gold corners (|x-448| > 106 in y=760..850)
    shoulder_hair_speck = (yy < 672) & (g > r + 4.0) & (g > 120.0)
    outer_cuff_speck = (yy >= 765) & (yy <= 858) & (np.abs(xx - 448.0) > 108.0) & (~is_skirt_white)
    torso_raw = (
        body_fg
        & (~arm_r_raw)
        & (~arm_l_raw)
        & (~shoulder_hair_speck)
        & (~outer_cuff_speck)
        & (yy <= skirt_hem_y + 12.0)
        & ((yy < 938) | is_skirt_white | charm_raw)
        & (~(charm_raw & (yy > 955)))
    )
    torso_raw = largest_component(torso_raw)
    torso_rgba = apply_part_mask(rgba, soft_mask_from_bool(torso_raw, 0.7))

    # Mirror clean left skirt over the charm footprint (y >= 826)
    inpaint_mask = soft_mask_from_bool(
        np.array(Image.fromarray(((charm_raw & (yy >= 826)).astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(7))) > 128,
        2.5,
    )
    mirrored = torso_rgba[:, ::-1, :].astype(np.float32)
    t_rgba = torso_rgba.astype(np.float32)
    t_rgba = t_rgba * (1.0 - inpaint_mask[:, :, None]) + mirrored * inpaint_mask[:, :, None]
    torso_rgba = np.clip(t_rgba, 0.0, 255.0).astype(np.uint8)

    # Subtle narrow inner collar extension strictly tucked behind chin (soft shadow grey, never pokes out!)
    collar_ext = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(collar_ext).rounded_rectangle([422, 636, 474, 666], radius=12, fill=(208, 206, 212, 255))
    collar_ext.alpha_composite(Image.fromarray(torso_rgba, "RGBA"))
    torso_rgba = np.array(collar_ext)

    raw_parts = {
        "leg_r":       (leg_r_rgba,    (396.0, 946.0)),
        "leg_l":       (leg_l_rgba,    (500.0, 946.0)),
        "arm_r_brush": (arm_r_rgba,    (368.0, 704.0)),
        "arm_l":       (arm_l_rgba,    (528.0, 704.0)),
        "torso_skirt": (torso_rgba,    (448.0, 930.0)),
        "charm":       (charm_rgba,    (536.0, 828.0)),
        "sprout_l":    (sprout_l_rgba, (282.0, 224.0)),
        "sprout_r":    (sprout_r_rgba, (614.0, 224.0)),
        "head_base":   (head_clean,    (448.0, 636.0)),
        "bangs_front": (bangs_rgba,    (448.0, 636.0)),
    }

    result = {}
    for name, (part_rgba, pivot) in raw_parts.items():
        im, bbox = crop_tight(part_rgba, pad=4)
        result[name] = (im, bbox, pivot)
    return result


def pack_atlas(parts: dict[str, tuple[Image.Image, tuple[int, int, int, int], tuple[float, float]]]):
    pad = 8
    ordered = sorted(parts.items(), key=lambda kv: kv[1][0].height, reverse=True)
    atlas_w = 1536
    x, y, row_h = pad, pad, 0
    placements: dict[str, tuple[int, int, int, int]] = {}
    for name, (im, _, _) in ordered:
        w, h = im.size
        if x + w + pad > atlas_w:
            x = pad
            y += row_h + pad
            row_h = 0
        placements[name] = (x, y, w, h)
        x += w + pad
        row_h = max(row_h, h)
    atlas_h = ((y + row_h + pad + 15) // 16) * 16

    atlas = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
    for name, (im, _, _) in ordered:
        px, py, _, _ = placements[name]
        atlas.paste(im, (px, py))

    return atlas, placements


def compose_pose(
    parts: dict[str, tuple[Image.Image, tuple[int, int, int, int], tuple[float, float]]],
    face_atlas: Image.Image,
    face_cells: dict,
    eyes: str = "eye-neutral",
    mouth: str = "mouth-smile",
    body_dy: float = 0.0,
    body_rot: float = 0.0,
    head_rot: float = 0.0,
    head_dy: float = 0.0,
    arm_r_rot: float = 0.0,
    arm_l_rot: float = 0.0,
    sprout_l_rot: float = 0.0,
    sprout_r_rot: float = 0.0,
    charm_rot: float = 0.0,
    leg_r_rot: float = 0.0,
    leg_l_rot: float = 0.0,
    canvas_w: int = 1040,
    canvas_h: int = 1360,
    origin_x: float = 520.0,
    origin_y: float = 1260.0,
) -> Image.Image:
    canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))

    def paste_transformed(im, bbox, pivot_ref, world_pivot, rot_deg):
        x0, y0, _, _ = bbox
        dx = x0 - pivot_ref[0]
        dy = y0 - pivot_ref[1]
        rad = int(math.ceil(math.hypot(im.width, im.height) + max(abs(dx), abs(dy)) + 16))
        side = rad * 2
        tmp = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        tmp.paste(im, (int(round(rad + dx)), int(round(rad + dy))))
        if abs(rot_deg) > 1e-3:
            tmp = tmp.rotate(rot_deg, resample=Image.Resampling.BICUBIC, expand=False)
        canvas.alpha_composite(tmp, (int(round(world_pivot[0] - rad)), int(round(world_pivot[1] - rad))))

    def rot_pt(px, py, cx, cy, deg):
        rad = math.radians(-deg)
        vx, vy = px - cx, py - cy
        return (cx + vx * math.cos(rad) - vy * math.sin(rad), cy + vx * math.sin(rad) + vy * math.cos(rad))

    off_x = origin_x - FEET_X
    off_y = origin_y - FEET_Y
    to_canvas = lambda pt: (pt[0] + off_x, pt[1] + off_y)

    body_piv_ref = (448.0, 930.0)
    bx, by = to_canvas(body_piv_ref)
    by += body_dy

    def child_of_body(ref_pt):
        cx, cy = to_canvas(ref_pt)
        return rot_pt(cx, cy + body_dy, bx, by, body_rot)

    for leg_name, lrot in [("leg_r", leg_r_rot), ("leg_l", leg_l_rot)]:
        im, bbox, piv = parts[leg_name]
        lx, ly = to_canvas(piv)
        paste_transformed(im, bbox, piv, (lx, ly + body_dy * 0.85), lrot)

    for arm_name, arot in [("arm_r_brush", arm_r_rot), ("arm_l", arm_l_rot)]:
        im, bbox, piv = parts[arm_name]
        paste_transformed(im, bbox, piv, child_of_body(piv), body_rot + arot)

    im, bbox, piv = parts["torso_skirt"]
    paste_transformed(im, bbox, piv, (bx, by), body_rot)

    im, bbox, piv = parts["charm"]
    paste_transformed(im, bbox, piv, child_of_body(piv), body_rot + charm_rot)

    head_piv_ref = (448.0, 636.0)
    hx, hy = child_of_body((head_piv_ref[0], head_piv_ref[1] + head_dy))
    total_head_rot = body_rot + head_rot

    def child_of_head(ref_pt):
        return rot_pt(hx + (ref_pt[0] - head_piv_ref[0]), hy + (ref_pt[1] - head_piv_ref[1]), hx, hy, total_head_rot)

    for sp_name, srot in [("sprout_l", sprout_l_rot), ("sprout_r", sprout_r_rot)]:
        im, bbox, piv = parts[sp_name]
        paste_transformed(im, bbox, piv, child_of_head(piv), total_head_rot + srot)

    im, bbox, piv = parts["head_base"]
    paste_transformed(im, bbox, piv, (hx, hy), total_head_rot)

    for cell_name, box in [(eyes, ANCHOR_EYE_BOX), (mouth, ANCHOR_MOUTH_BOX)]:
        c = face_cells[cell_name]
        cell_im = face_atlas.crop((c["x"], c["y"], c["x"] + c["width"], c["y"] + c["height"]))
        cell_im = cell_im.resize((box[2] - box[0], box[3] - box[1]), Image.Resampling.LANCZOS)
        paste_transformed(cell_im, box, head_piv_ref, (hx, hy), total_head_rot)

    im, bbox, piv = parts["bangs_front"]
    paste_transformed(im, bbox, piv, (hx, hy), total_head_rot)

    return canvas


def fit_and_save_still(pose_im, target_size, out_path, crop_box=None, bottom_margin=18, top_margin=24) -> int:
    tw, th = target_size
    if crop_box is not None:
        cropped = pose_im.crop(crop_box)
        scale = min(tw / cropped.width, th / cropped.height)
        nw, nh = int(round(cropped.width * scale)), int(round(cropped.height * scale))
        resized = cropped.convert("RGBa").resize((nw, nh), Image.Resampling.LANCZOS).convert("RGBA")
        out = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
        out.alpha_composite(resized, ((tw - nw) // 2, th - nh))
    else:
        arr = np.array(pose_im)
        ys, xs = np.where(arr[:, :, 3] > 8)
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        cropped = pose_im.crop((x0, y0, x1, y1))
        scale = min((tw - 24) / cropped.width, (th - top_margin - bottom_margin) / cropped.height)
        nw, nh = int(round(cropped.width * scale)), int(round(cropped.height * scale))
        resized = cropped.convert("RGBa").resize((nw, nh), Image.Resampling.LANCZOS).convert("RGBA")
        out = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
        out.alpha_composite(resized, ((tw - nw) // 2, th - bottom_margin - nh))

    for q in (92, 88, 84, 78, 72):
        out.save(out_path, "WEBP", quality=q, method=6)
        sz = os.path.getsize(out_path)
        if sz <= 120_000:
            return sz
    raise RuntimeError(f"{out_path} exceeded 120 KB")


def main() -> None:
    os.makedirs(OUT_CAST_DIR, exist_ok=True)
    os.makedirs(PROV_CAST_DIR, exist_ok=True)
    os.makedirs(DEBUG_DIR, exist_ok=True)

    anchor = Image.open(ANCHOR_PATH).convert("RGB")
    rgba = remove_flat_bg(np.array(anchor, dtype=np.float32))
    parts = segment_all_parts(rgba)

    atlas, placements = pack_atlas(parts)
    atlas.save(OUT_PUPPET_WEBP, "WEBP", quality=92, method=6)
    atlas_bytes = os.path.getsize(OUT_PUPPET_WEBP)
    print(f"Packed puppet atlas: {OUT_PUPPET_WEBP} ({atlas.width}x{atlas.height}, {atlas_bytes/1024:.1f} KB)")

    manifest = {
        "image": "/world/cast/ge-chan-puppet.webp",
        "faceAtlas": "/world/models/ge-chan-face-atlas.png",
        "atlasWidth": atlas.width,
        "atlasHeight": atlas.height,
        "refWidth": REF_W,
        "refHeight": REF_H,
        "feet": [FEET_X, FEET_Y],
        "heightPx": FIG_HEIGHT_PX,
        "worldHeight": 1.186,
        "bodyPivot": [448.0, 930.0],
        "headPivot": [448.0, 636.0],
        "eyeBox": list(ANCHOR_EYE_BOX),
        "mouthBox": list(ANCHOR_MOUTH_BOX),
        "parts": {},
    }
    for name, (_, bbox, pivot) in parts.items():
        px, py, pw, ph = placements[name]
        manifest["parts"][name] = {
            "atlas": [px, py, pw, ph],
            "refBbox": list(bbox),
            "pivot": list(pivot),
        }
    with open(OUT_PUPPET_JSON, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")

    dbg = Image.new("RGBA", atlas.size, (20, 28, 46, 255))
    dbg.alpha_composite(atlas)
    dbg.convert("RGB").save(os.path.join(DEBUG_DIR, "puppet-atlas-dark.png"))

    face_atlas = Image.open(FACE_ATLAS_PATH).convert("RGBA")
    with open(FACE_JSON_PATH, "r", encoding="utf-8") as f:
        face_cells = json.load(f)["cells"]

    pose_neutral = compose_pose(parts, face_atlas, face_cells, eyes="eye-neutral", mouth="mouth-smile")
    pose_cheer = compose_pose(
        parts, face_atlas, face_cells,
        eyes="eye-happy", mouth="mouth-open",
        body_dy=-22.0, body_rot=-2.5, head_rot=4.5, head_dy=-3.0,
        arm_r_rot=-60.0, arm_l_rot=62.0,
        sprout_l_rot=-11.0, sprout_r_rot=11.0,
        charm_rot=-15.0, leg_r_rot=-7.0, leg_l_rot=7.0,
    )
    pose_worried = compose_pose(
        parts, face_atlas, face_cells,
        eyes="eye-worried", mouth="mouth-worried",
        body_dy=10.0, body_rot=2.0, head_rot=-6.5, head_dy=3.0,
        arm_r_rot=10.0, arm_l_rot=-10.0,
        sprout_l_rot=17.0, sprout_r_rot=-17.0,
        charm_rot=8.0,
    )
    pose_wave = compose_pose(
        parts, face_atlas, face_cells,
        eyes="eye-neutral", mouth="mouth-smile",
        body_dy=-5.0, body_rot=-2.5, head_rot=5.0,
        arm_r_rot=-10.0, arm_l_rot=70.0,
        sprout_l_rot=-6.0, sprout_r_rot=8.0,
        charm_rot=-9.0,
    )

    stills_meta = [
        ("ge-chan-full", pose_neutral, (606, 1040), None,
         "2x full-body 2D cast still of Ge-chan (rest pose, eye-neutral + mouth-smile, transparent RGBA WebP)",
         "Composited from the Honkai-chibi 2D layered puppet (Antigravity image-generator front-anchor.png + expressions.png via scripts/art/pack_ge_chan_puppet.py), neutral standing pose."),
        ("ge-chan-bust", pose_neutral, (606, 636), (160, 120, 880, 876),
         "2x head-and-shoulders 2D bust still of Ge-chan for dialogue/tip cards (face centered in top 60%)",
         "Composited from the Honkai-chibi 2D layered puppet (Antigravity image-generator front-anchor.png + expressions.png via scripts/art/pack_ge_chan_puppet.py), head-and-shoulders bust framing."),
        ("ge-chan-full-cheer", pose_cheer, (606, 1040), None,
         "2x celebratory mood full-body 2D still of Ge-chan (cheer pose + eye-happy + mouth-open)",
         "Composited from the Honkai-chibi 2D layered puppet (Antigravity image-generator front-anchor.png + expressions.png via scripts/art/pack_ge_chan_puppet.py), cheerful raised-arms pose with happy eyes and open smile."),
        ("ge-chan-full-worried", pose_worried, (606, 1040), None,
         "2x worried mood full-body 2D still of Ge-chan (worried pose + eye-worried + mouth-worried)",
         "Composited from the Honkai-chibi 2D layered puppet (Antigravity image-generator front-anchor.png + expressions.png via scripts/art/pack_ge_chan_puppet.py), gentle worried slump with droopy leaf sprouts and worried eyes/mouth."),
    ]

    for name, im, size, cbox, purpose, prompt in stills_meta:
        out_webp = os.path.join(OUT_CAST_DIR, f"{name}.webp")
        sz = fit_and_save_still(im, size, out_webp, crop_box=cbox)
        print(f"Packed {out_webp}: {size[0]}x{size[1]}, {sz:,} bytes ({sz/1024:.1f} KB)")

        prov_path = os.path.join(PROV_CAST_DIR, f"{name}.webp.json")
        with open(prov_path, "w", encoding="utf-8") as f:
            json.dump({
                "prompt": prompt,
                "model": "antigravity-image-generator + scripts/art/pack_ge_chan_puppet.py",
                "date": DATE_STR,
                "purpose": purpose,
            }, f, indent=2)
            f.write("\n")

    with open(os.path.join(PROV_CAST_DIR, "ge-chan-puppet.webp.json"), "w", encoding="utf-8") as f:
        json.dump({
            "prompt": "10-part layered 2D anime-chibi puppet atlas segmented and inpainted from Antigravity image-generator front-anchor.png (Honkai-chibi proportions, mint bob, leaf sprouts, navy/gold Chinese jacket, pleated skirt with mint lattice hem, red lantern-seal charm, brush, green Mary Janes) for natural hierarchical 2D animation in three.js.",
            "model": "antigravity-image-generator + scripts/art/pack_ge_chan_puppet.py",
            "date": DATE_STR,
            "purpose": "Shipped 2D layered puppet atlas for live animated Ge-chan across LevelClear, Practice, and the 3D region trail.",
        }, f, indent=2)
        f.write("\n")

    for bg_name, bg_rgb in [("night", (20, 28, 46)), ("paper", (251, 250, 245))]:
        poses_to_show = [
            ("neutral", pose_neutral),
            ("wave", pose_wave),
            ("cheer", pose_cheer),
            ("worried", pose_worried),
        ]
        cw, ch, pad = 380, 500, 18
        sheet = Image.new("RGBA", (len(poses_to_show) * (cw + pad) + pad, ch + 60), (*bg_rgb, 255))
        draw = ImageDraw.Draw(sheet)
        fg_col = (232, 236, 244, 255) if bg_name == "night" else (31, 42, 68, 255)
        for i, (lbl, pim) in enumerate(poses_to_show):
            sc = min(cw / pim.width, ch / pim.height)
            nw, nh = int(round(pim.width * sc)), int(round(pim.height * sc))
            rim = pim.convert("RGBa").resize((nw, nh), Image.Resampling.LANCZOS).convert("RGBA")
            x0 = pad + i * (cw + pad)
            sheet.alpha_composite(rim, (x0 + (cw - nw) // 2, 12 + ch - nh))
            draw.text((x0 + 8, ch + 22), lbl, fill=fg_col)
        sheet.convert("RGB").save(os.path.join(DEBUG_DIR, f"poses-{bg_name}.png"))

    print("Wrote debug sheets to", DEBUG_DIR)


if __name__ == "__main__":
    main()
