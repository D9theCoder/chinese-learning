"""Pack the anime cel cast: Ge-chan's layered puppet, face atlas and stills, and the
A-zhu and Xiao Deng stills (owner direction 2026-11-30).

    python3 scripts/art/pack_cel_cast.py [ge-chan] [a-zhu] [xiao-deng]
        [--art DIR] [--out public/world] [--provenance DIR] [--debug DIR]

The art directory holds the generated pictures on a flat magenta background:
`ge-chan-base.png`, `a-zhu.png`, `xiao-deng.png`, Ge-chan's expression edits of
the base picture (any of `ge-chan-{blink,happy,surprised,worried,talk}.png`), and
`notes-*.json` files giving each picture's prompt and model:
{"model": ..., "files": {"<name>.png": {"prompt": ..., "model": ...}}}.

The face is never cut out of the head. `head_base` keeps the neutral face as it
was painted, the resting cells are empty, and every other face cell holds only the
pixels that expression edits change, so there is no skin to paint over. An
expression with no edit yet shows the neutral face.

Body parts are traced by hand on the 896x1200 drawing (coordinates below), which
keeps the pivots of the earlier puppet.
"""

import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

REPO = Path(__file__).resolve().parents[2]
ART = Path("/home/kevin/coding/express-art-inbox/cast-cel")
PROVENANCE = REPO / "docs/kanban/active/express-living-worlds-26-11-2026/provenance/cast"
DATE = "2026-11-30"
# The pictures that the first notes file lists under the generator's own names.
NOTED_AS = {"ge-chan-base.png": "ge_cel_1.png", "ge-chan-talk.png": "ge_cel_1_talk.png",
            "a-zhu.png": "zhu_cel.png", "xiao-deng.png": "deng_cel.png"}
# That file names only the image tool; this is the worker model that drove it.
DROVE = {"notes-2026-11-30.json": "Antigravity gemini-4-hydrogen generate_image"}

REF = (896, 1200)
ANCHOR_BBOX = (136, 60, 759, 1146)  # where the puppet's pivots expect the figure
FEET = (448.0, 1144.0)
BODY_PIVOT = (448.0, 930.0)
HEAD_PIVOT = (448.0, 636.0)
EYE_BOX = (256, 380, 640, 572)  # 384x192, one atlas cell at native size
MOUTH_BOX = (352, 532, 544, 628)  # 2:1 like a cell
EYE_REGION = (250, 396, 646, 570)
# The wide open mouth reaches up between the eyes, so below MOUTH_BOX's top this column is the mouth's.
MOUTH_REGION = (392, 534, 504, 628)
CELL = (384, 192)

CELLS = {
    "eye-neutral": (0, 0), "eye-blink": (1, 0), "eye-happy": (2, 0), "eye-surprised": (3, 0), "eye-worried": (0, 1),
    "mouth-smile": (0, 2), "mouth-open": (1, 2), "mouth-o": (2, 2), "mouth-worried": (3, 2),
}
# Which edit each cell is taken from, first one present wins.
SOURCES = {
    "eye-blink": ("blink",), "eye-happy": ("happy",), "eye-surprised": ("surprised",), "eye-worried": ("worried",),
    "mouth-open": ("happy", "talk"), "mouth-o": ("talk", "surprised"), "mouth-worried": ("worried",),
}

# Outlines, in drawing coordinates. Outside the figure they may be loose; along a
# seam with another part they follow the painted line.
ARM_R = [(371, 652), (358, 662), (344, 676), (318, 708), (298, 732), (268, 763), (254, 772), (236, 770), (222, 790),
         (206, 806), (186, 792), (166, 762), (140, 754), (122, 766), (122, 794), (136, 820), (166, 836), (192, 846),
         (190, 872), (204, 886), (226, 890), (246, 906), (268, 916), (294, 912), (298, 894), (282, 876), (296, 872),
         (310, 866), (324, 848), (329, 828), (330, 820), (336, 810), (342, 801), (347, 791), (352, 782), (357, 773),
         (361, 758), (365, 744), (369, 716),
         (368, 690), (361, 663)]
ARM_L = [(529, 652), (531, 690), (526, 716), (531, 746), (541, 769), (547, 782), (553, 796), (558, 808), (564, 818), (570, 828), (571, 836),
         (590, 866), (604, 874), (626, 866), (650, 888), (682, 888), (704, 868), (702, 848), (686, 842), (670, 826),
         (682, 816), (680, 796), (662, 776), (645, 768), (624, 749), (604, 731), (584, 709), (564, 687), (548, 667),
         (531, 653)]
CHARM = [(528, 834), (546, 833), (550, 846), (572, 848), (580, 856), (582, 896), (575, 905), (566, 908), (572, 916),
         (580, 968), (572, 978), (548, 978), (542, 920), (544, 908), (530, 905), (516, 892), (512, 866), (518, 850),
         (534, 847)]
SPROUT_LEFT = [(128, 40), (302, 40), (303, 193), (294, 194), (275, 209), (257, 227), (242, 244), (232, 252), (128, 252)]
SPROUT_RIGHT = [(895 - x, y) for x, y in SPROUT_LEFT]
# Everything above this line (and not a leaf or an arm) is the head.
NECK = [(100, 668), (300, 668), (330, 668), (345, 656), (360, 651), (375, 647), (390, 645), (398, 645), (408, 644),
        (425, 645), (448, 648), (470, 645), (488, 644), (498, 645), (505, 645), (518, 647), (535, 651), (550, 656),
        (565, 670), (796, 668)]


def key_magenta(path: Path) -> Image.Image:
    rgb = np.asarray(Image.open(path).convert("RGB"), dtype=np.float32)
    edge = max(4, rgb.shape[0] // 100)
    frame = np.concatenate([rgb[:edge].reshape(-1, 3), rgb[-edge:].reshape(-1, 3),
                            rgb[:, :edge].reshape(-1, 3), rgb[:, -edge:].reshape(-1, 3)])
    back = np.median(frame, axis=0)
    if not (back[0] > 150 and back[2] > 150 and back[1] < 110):
        raise SystemExit(f"{path.name}: the background is not magenta ({back.astype(int).tolist()})")
    alpha = np.clip((np.abs(rgb - back).max(axis=-1) - 40.0) / 70.0, 0.0, 1.0)
    # The last few rows and columns carry a faint off-colour line.
    alpha[:4] = alpha[-4:] = 0
    alpha[:, :4] = alpha[:, -4:] = 0
    alpha[alpha < 0.12] = 0
    colour = np.clip((rgb - (1.0 - np.clip(alpha, 0.35, 1.0)[..., None]) * back) / np.clip(alpha, 0.35, 1.0)[..., None], 0, 255)
    solid = Image.fromarray(((alpha > 0.98) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))
    rim = (alpha > 0) & (np.asarray(solid) < 128)
    spill = np.clip(np.minimum(colour[..., 0], colour[..., 2]) - colour[..., 1], 0, None) * rim
    colour[..., 0] -= spill
    colour[..., 2] -= spill
    return Image.fromarray(np.dstack([colour, alpha * 255.0]).round().astype(np.uint8), "RGBA")


def bbox(im: Image.Image) -> tuple[int, int, int, int]:
    return im.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()


def resize(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    return im.convert("RGBa").resize(size, Image.Resampling.LANCZOS).convert("RGBA")


def placement(base: Image.Image):
    """Scale and offset that stand the base figure where the pivots expect it."""
    box = bbox(base)
    k = (ANCHOR_BBOX[3] - ANCHOR_BBOX[1]) / (box[3] - box[1])
    offset = (round((ANCHOR_BBOX[0] + ANCHOR_BBOX[2]) / 2 - k * (box[0] + box[2]) / 2), round(ANCHOR_BBOX[3] - k * box[3]))
    size = base.size

    def place(im: Image.Image) -> Image.Image:
        if im.size != size:
            im = resize(im, size)
        scaled = resize(im, (round(size[0] * k), round(size[1] * k)))
        out = Image.new("RGBA", REF)
        out.paste(scaled, offset, scaled)
        return out

    return place


def polygon(points) -> np.ndarray:
    mask = Image.new("L", (REF[0] * 4, REF[1] * 4), 0)
    ImageDraw.Draw(mask).polygon([(x * 4, y * 4) for x, y in points], fill=255)
    return np.asarray(mask.resize(REF, Image.Resampling.LANCZOS), dtype=np.float32) / 255.0


def grown(mask: np.ndarray, size: int) -> np.ndarray:
    im = Image.fromarray((mask * 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.MaxFilter(size)), dtype=np.float32) / 255.0


def part(rgba: np.ndarray, mask: np.ndarray) -> np.ndarray:
    out = rgba.copy()
    out[..., 3] = out[..., 3] * np.clip(mask, 0.0, 1.0)
    return out


def under(top: np.ndarray, points, fill, outline=None) -> np.ndarray:
    """Put a flat shape behind a part, for what shows when a joint turns."""
    back = Image.new("RGBA", (REF[0] * 4, REF[1] * 4), (0, 0, 0, 0))
    ImageDraw.Draw(back).polygon([(x * 4, y * 4) for x, y in points], fill=fill, outline=outline, width=12)
    back = back.resize(REF, Image.Resampling.LANCZOS)
    back.alpha_composite(Image.fromarray(top.round().astype(np.uint8), "RGBA"))
    return np.asarray(back, dtype=np.float32)


def sample(rgba: np.ndarray, x: int, y: int) -> tuple[int, int, int, int]:
    patch = rgba[y - 3:y + 4, x - 3:x + 4, :3].reshape(-1, 3)
    return (*(int(v) for v in np.median(patch, axis=0)), 255)


def disc(x: float, y: float, radius: float) -> list[tuple[float, float]]:
    return [(x + radius * math.cos(i / 24 * math.tau), y + radius * math.sin(i / 24 * math.tau)) for i in range(24)]


def patches(mask: np.ndarray):
    """The connected patches of a small mask, each a list of (y, x)."""
    left = set(zip(*(axis.tolist() for axis in np.nonzero(mask))))
    while left:
        patch = [left.pop()]
        for y, x in patch:
            for near in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if near in left:
                    left.remove(near)
                    patch.append(near)
        yield patch


def filled(shape, pixels) -> np.ndarray:
    """A mask with the listed (y, x) pixels set."""
    out = np.zeros(shape, dtype=bool)
    if pixels:
        out[tuple(np.array(pixels).T)] = True
    return out


def largest(mask: np.ndarray) -> np.ndarray:
    """The largest connected patch of a small mask."""
    return filled(mask.shape, max(patches(mask), key=len, default=[]))


def segment(figure: Image.Image) -> dict[str, tuple[np.ndarray, tuple[float, float]]]:
    rgba = np.asarray(figure, dtype=np.float32)
    r, g, b = rgba[..., 0], rgba[..., 1], rgba[..., 2]
    yy, xx = np.mgrid[0:REF[1], 0:REF[0]]
    arm_r, arm_l = polygon(ARM_R), polygon(ARM_L)
    arms = np.clip(arm_r + arm_l, 0, 1)
    # The charm is the red and gold inside its outline, not the skirt around it.
    red = largest(((r - b > 40) & (r - g > 12)) & (polygon(CHARM) > 0.5))
    charm_mask = grown(red.astype(np.float32), 3) * grown(polygon(CHARM), 3)
    left_mask, right_mask = polygon(SPROUT_LEFT), polygon(SPROUT_RIGHT)
    sprouts = np.clip(left_mask + right_mask, 0, 1)
    above = polygon([(100, 0), *NECK, (796, 0)])

    head = part(rgba, above * (1 - sprouts) * (1 - arms))

    leaf = sample(rgba, 238, 232)
    stem = [(244, 234), (260, 214), (288, 190), (320, 218), (268, 264)]  # bridges the leaf and the hair in front
    sprout_left = under(part(rgba, left_mask), stem, leaf)
    sprout_right = under(part(rgba, right_mask), [(895 - x, y) for x, y in stem], leaf)

    # Arms sit behind the jacket, so each carries a plug that stays under it.
    sleeve = sample(rgba, 330, 745)
    # The plug is a disc on the shoulder pivot, so it looks the same however the arm turns,
    # and a wedge up into the shoulder that closes the gap when the arm drops.
    ink = sample(rgba, 300, 733)
    wedge = [(352, 668), (374, 650), (396, 658), (398, 704), (368, 704)]
    arm_r_part = under(under(part(rgba, arm_r), wedge, sleeve), disc(368, 704, 23), sleeve, ink)
    arm_l_part = under(under(part(rgba, arm_l), [(895 - x, y) for x, y in wedge], sleeve), disc(528, 704, 23), sleeve, ink)

    # Legs start below the hem and run on up under the skirt.
    legs = rgba.copy()
    hidden = (charm_mask > 0.05) | (grown(polygon(CHARM), 5) > 0.5) & (yy >= 940)
    legs[hidden] = rgba[:, ::-1][hidden]  # the other leg's pixels where the tassel hangs
    legs[920:966] = legs[966:967]
    leg_band = (yy >= 920) & (xx >= 300) & (xx <= 596)
    leg_r_part = part(legs, (leg_band & (xx < 448)).astype(np.float32))
    leg_l_part = part(legs, (leg_band & (xx >= 448)).astype(np.float32))

    torso = rgba.copy()
    # Under the charm: the same stretch of skirt from the other side.
    footprint = (grown(charm_mask, 13) > 0.05) & (yy >= 838)
    torso[footprint] = rgba[:, ::-1][footprint]
    skirt_or_jacket = (yy < 962) & ((yy < 936) | ~((r > 190) & (r - g > 12) & (r - b > 12)))
    torso_mask = (1 - above) * (1 - arms) * skirt_or_jacket
    torso_mask[(yy >= 962)] = 0
    torso = part(torso, torso_mask)
    # The collar runs on up behind the chin.
    collar = sample(rgba, 428, 664)
    torso = under(torso, [(408, 628), (488, 628), (492, 662), (448, 672), (404, 662)], collar)

    charm = part(rgba, charm_mask)

    return {
        "leg_r": (leg_r_part, (396.0, 946.0)),
        "leg_l": (leg_l_part, (500.0, 946.0)),
        "arm_r_brush": (arm_r_part, (368.0, 704.0)),
        "arm_l": (arm_l_part, (528.0, 704.0)),
        "torso_skirt": (torso, BODY_PIVOT),
        "charm": (charm, (536.0, 828.0)),
        "sprout_l": (sprout_left, (282.0, 224.0)),
        "sprout_r": (sprout_right, (614.0, 224.0)),
        "head_base": (head, HEAD_PIVOT),
    }


def crop_tight(rgba: np.ndarray, pad: int = 4):
    ys, xs = np.where(rgba[..., 3] > 2)
    box = (max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad),
           min(REF[0], int(xs.max()) + 1 + pad), min(REF[1], int(ys.max()) + 1 + pad))
    im = Image.fromarray(rgba[box[1]:box[3], box[0]:box[2]].round().astype(np.uint8), "RGBA")
    return im, box


def face_cells(base: Image.Image, edits: dict[str, Image.Image]) -> tuple[Image.Image, dict]:
    """The face atlas: for each state, the pixels under what the edits change."""
    flat = np.asarray(base, dtype=np.float32)
    yy, xx = np.mgrid[0:REF[1], 0:REF[0]]
    solid = flat[..., 3] > 250

    def region(box):
        return (xx >= box[0]) & (xx < box[2]) & (yy >= box[1]) & (yy < box[3])

    matched, changed = {}, {}
    report = {}
    ring = region((220, 360, 676, 660)) & ~region(EYE_REGION) & ~region(MOUTH_REGION) & solid
    for name, edit in edits.items():
        pixels = np.asarray(edit, dtype=np.float32).copy()
        same = ring & (pixels[..., 3] > 250) & (np.abs(pixels - flat)[..., :3].max(axis=-1) < 18)
        offset = (flat[same, :3] - pixels[same, :3]).mean(axis=0)  # the edit's colour drift
        pixels[..., :3] = np.clip(pixels[..., :3] + offset, 0, 255)
        matched[name] = pixels
        changed[name] = (np.abs(pixels - flat)[..., :3].max(axis=-1) > 26) & solid
        report[name] = [round(float(v), 2) for v in offset]

    def feathered(union):
        if not union.any():
            return np.zeros(solid.shape, dtype=np.float32)
        im = Image.fromarray((union * 255).astype(np.uint8))
        # Close the gaps inside an eye, take in the soft edges, then feather.
        im = im.filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(2.0))
        out = np.asarray(im, dtype=np.float32) / 255.0
        return np.clip(out * 1.35, 0, 1) * solid

    def mouth_of(name):
        """One edit's changes in the mouth's column, without eye corners that only reach into it."""
        window = changed[name] & region((EYE_BOX[0], MOUTH_REGION[1], EYE_BOX[2], MOUTH_REGION[3]))
        inside = [pixel for patch in patches(window)
                  if all(MOUTH_REGION[0] <= x < MOUTH_REGION[2] for _, x in patch) for pixel in patch]
        return filled(solid.shape, inside)

    eye_union = np.zeros(solid.shape, dtype=bool)
    for name in matched:
        if name != "talk":
            eye_union |= changed[name] & region(EYE_REGION)
    eye_mask = feathered(eye_union)
    mouths = (xx >= MOUTH_REGION[0]) & (xx < MOUTH_REGION[2]) & (yy >= MOUTH_BOX[1])
    eye_mask[mouths] = 0
    # Each mouth cell covers only what its own picture changes.
    mouth_masks = {}
    for name in matched:
        mouth_masks[name] = feathered(mouth_of(name))
        mouth_masks[name][~mouths] = 0
        if np.minimum(eye_mask, mouth_masks[name]).max() > 0.02:
            raise SystemExit("the eye and mouth patches overlap")

    atlas = Image.new("RGBA", (CELL[0] * 4, CELL[1] * 4), (0, 0, 0, 0))
    cells = {}
    used = {}
    for name, (column, row) in CELLS.items():
        eyes = name.startswith("eye-")
        source = next((edit for edit in SOURCES.get(name, ()) if edit in matched), None)
        box = EYE_BOX if eyes else MOUTH_BOX
        x, y = column * CELL[0], row * CELL[1]
        # The resting face is already on head_base, so a resting cell stays empty.
        if source is not None:
            patch = part(matched[source], (eye_mask if eyes else mouth_masks[source]) * (flat[..., 3] / 255.0))
            tile = Image.fromarray(patch[box[1]:box[3], box[0]:box[2]].round().astype(np.uint8), "RGBA")
            atlas.paste(resize(tile, CELL), (x, y))
        cells[name] = {
            "x": x, "y": y, "width": CELL[0], "height": CELL[1],
            "uv": {"u": x / atlas.width, "v": 1 - (y + CELL[1]) / atlas.height, "w": 0.25, "h": 0.25},
            "uvGltf": {"u": x / atlas.width, "v": y / atlas.height, "w": 0.25, "h": 0.25},
        }
        used[name] = source or "neutral"
    return atlas, {"cells": cells, "used": used, "drift": report}


def compose(parts, atlas, cells, eyes="eye-neutral", mouth="mouth-smile", body=(0.0, 0.0), head=(0.0, 0.0),
            arms=(0.0, 0.0), sprouts=(0.0, 0.0), charm=0.0, legs=(0.0, 0.0)) -> Image.Image:
    """Draw the puppet in a pose. Turns are degrees, anticlockwise; (dy, turn) for body and head."""
    canvas = Image.new("RGBA", (1040, 1360), (0, 0, 0, 0))
    off = (520 - FEET[0], 1260 - FEET[1])

    def paste(im, box, pivot, at, turn):
        dx, dy = box[0] - pivot[0], box[1] - pivot[1]
        rad = int(math.ceil(math.hypot(im.width, im.height) + max(abs(dx), abs(dy)) + 16))
        layer = Image.new("RGBA", (rad * 2, rad * 2), (0, 0, 0, 0))
        layer.paste(im, (round(rad + dx), round(rad + dy)))
        if abs(turn) > 1e-3:
            layer = layer.convert("RGBa").rotate(turn, resample=Image.Resampling.BICUBIC).convert("RGBA")
        canvas.alpha_composite(layer, (round(at[0] - rad), round(at[1] - rad)))

    def turned(point, centre, turn):
        a = math.radians(-turn)
        vx, vy = point[0] - centre[0], point[1] - centre[1]
        return (centre[0] + vx * math.cos(a) - vy * math.sin(a), centre[1] + vx * math.sin(a) + vy * math.cos(a))

    on_canvas = lambda p: (p[0] + off[0], p[1] + off[1])
    body_at = (on_canvas(BODY_PIVOT)[0], on_canvas(BODY_PIVOT)[1] + body[0])

    def of_body(point):
        x, y = on_canvas(point)
        return turned((x, y + body[0]), body_at, body[1])

    for name, turn in (("leg_r", legs[0]), ("leg_l", legs[1])):
        im, box, pivot = parts[name]
        x, y = on_canvas(pivot)
        paste(im, box, pivot, (x, y + body[0] * 0.85), turn)
    for name, turn in (("arm_r_brush", arms[0]), ("arm_l", arms[1])):
        im, box, pivot = parts[name]
        paste(im, box, pivot, of_body(pivot), body[1] + turn)
    im, box, pivot = parts["torso_skirt"]
    paste(im, box, pivot, body_at, body[1])
    im, box, pivot = parts["charm"]
    paste(im, box, pivot, of_body(pivot), body[1] + charm)

    head_at = of_body((HEAD_PIVOT[0], HEAD_PIVOT[1] + head[0]))
    head_turn = body[1] + head[1]

    def of_head(point):
        return turned((head_at[0] + point[0] - HEAD_PIVOT[0], head_at[1] + point[1] - HEAD_PIVOT[1]), head_at, head_turn)

    for name, turn in (("sprout_l", sprouts[0]), ("sprout_r", sprouts[1])):
        im, box, pivot = parts[name]
        paste(im, box, pivot, of_head(pivot), head_turn + turn)
    im, box, pivot = parts["head_base"]
    paste(im, box, pivot, head_at, head_turn)
    for cell, box in ((eyes, EYE_BOX), (mouth, MOUTH_BOX)):
        c = cells[cell]
        tile = atlas.crop((c["x"], c["y"], c["x"] + c["width"], c["y"] + c["height"]))
        paste(resize(tile, (box[2] - box[0], box[3] - box[1])), box, HEAD_PIVOT, head_at, head_turn)
    return canvas


CHEER = {"eyes": "eye-happy", "mouth": "mouth-open", "body": (-22.0, -2.5), "head": (-3.0, 4.5), "arms": (-60.0, 62.0),
         "sprouts": (-11.0, 11.0), "charm": -15.0, "legs": (-7.0, 7.0)}
WORRIED = {"eyes": "eye-worried", "mouth": "mouth-worried", "body": (10.0, 2.0), "head": (3.0, -6.5), "arms": (10.0, -10.0),
           "sprouts": (17.0, -17.0), "charm": 8.0}


def save_still(im: Image.Image, path: Path) -> None:
    for quality in (92, 88, 84, 78, 72):
        im.save(path, "WEBP", quality=quality, method=6)
        if path.stat().st_size <= 120_000:
            return
    raise SystemExit(f"{path.name} is over 120 KB")


def fit(im: Image.Image, size, margin_x: int, top: int, bottom: int) -> Image.Image:
    """The figure inside `size`, centred, standing `bottom` px above the edge."""
    fig = im.crop(bbox(im))
    k = min((size[0] - margin_x) / fig.width, (size[1] - top - bottom) / fig.height)
    fig = resize(fig, (round(fig.width * k), round(fig.height * k)))
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    out.alpha_composite(fig, ((size[0] - fig.width) // 2, size[1] - bottom - fig.height))
    return out


def note(provenance: Path, name: str, source: dict, purpose: str, edits: dict | None = None) -> None:
    """Provenance of one shipped picture: what made its source, and any edit that shows in it."""
    record = {"prompt": source["prompt"], "model": f"{source['model']} + scripts/art/pack_cel_cast.py"}
    if "seed" in source:
        record["seed"] = source["seed"]
    if edits:
        record["edits"] = edits
    record |= {"date": DATE, "purpose": purpose}
    (provenance / f"{name}.webp.json").write_text(json.dumps(record, indent=2, ensure_ascii=False) + "\n")


def notes(art: Path):
    """Looks up a picture's prompt and model; refuses to pack one that has none recorded."""
    found = {}
    for path in sorted(art.glob("notes-*.json")):
        listed = json.loads(path.read_text())
        for name, entry in listed["files"].items():
            model = entry.get("model") or DROVE.get(path.name) or listed.get("model") or listed.get("tool_model")
            if entry.get("prompt") and model and entry.get("status", "ok") == "ok":
                kept = {"prompt": entry["prompt"].replace(str(Path.home()), "~"), "model": model}
                kept |= {key: entry[key] for key in ("seed", "registration") if key in entry}
                found[name] = kept

    def of(file: str) -> dict:
        entry = found.get(file) or found.get(NOTED_AS.get(file, ""))
        if not entry:
            raise SystemExit(f"{file}: no prompt and model in {art}/notes-*.json")
        return entry

    return of


def pack_ge_chan(art: Path, out: Path, provenance: Path, debug: Path | None, said) -> None:
    source = said("ge-chan-base.png")
    keyed = key_magenta(art / "ge-chan-base.png")
    place = placement(keyed)
    base = place(keyed)
    edits, made = {}, {}
    for name in ("blink", "happy", "surprised", "worried", "talk"):
        path = art / f"ge-chan-{name}.png"
        if path.exists():
            made[name] = said(path.name)
            edits[name] = place(key_magenta(path))

    parts = {}
    for name, (pixels, pivot) in segment(base).items():
        im, box = crop_tight(pixels)
        parts[name] = (im, box, pivot)

    # The fringe is part of the head now; the runtime still asks for the part.
    spacer = Image.new("RGBA", (2, 2), (0, 0, 0, 0))
    parts["bangs_front"] = (spacer, (447, 400, 449, 402), HEAD_PIVOT)

    pad, width = 8, 1536
    x = y = pad
    row = 0
    where = {}
    for name, (im, _, _) in sorted(parts.items(), key=lambda kv: kv[1][0].height, reverse=True):
        if x + im.width + pad > width:
            x, y, row = pad, y + row + pad, 0
        where[name] = (x, y, im.width, im.height)
        x += im.width + pad
        row = max(row, im.height)
    height = ((y + row + pad + 15) // 16) * 16
    sheet = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    for name, (im, _, _) in parts.items():
        sheet.paste(im, where[name][:2])
    sheet.save(out / "cast/ge-chan-puppet.webp", "WEBP", quality=92, method=6)

    manifest = {
        "image": "/world/cast/ge-chan-puppet.webp",
        "faceAtlas": "/world/models/ge-chan-face-atlas.png",
        "atlasWidth": width, "atlasHeight": height,
        "refWidth": REF[0], "refHeight": REF[1],
        "feet": list(FEET), "heightPx": 1084.0, "worldHeight": 1.186,
        "bodyPivot": list(BODY_PIVOT), "headPivot": list(HEAD_PIVOT),
        "eyeBox": list(EYE_BOX), "mouthBox": list(MOUTH_BOX),
        "parts": {name: {"atlas": list(where[name]), "refBbox": list(box), "pivot": list(pivot)}
                  for name, (_, box, pivot) in parts.items()},
    }
    (out / "cast/ge-chan-puppet.json").write_text(json.dumps(manifest, indent=2) + "\n")

    atlas, face = face_cells(base, edits)
    atlas.save(out / "models/ge-chan-face-atlas.png", optimize=True)
    (out / "models/ge-chan-face-atlas.json").write_text(json.dumps({
        "image": "ge-chan-face-atlas.png", "width": atlas.width, "height": atlas.height,
        "cellWidth": CELL[0], "cellHeight": CELL[1], "defaultEyes": "eye-neutral", "defaultMouth": "mouth-smile",
        "notes": "Each cell holds only the pixels an expression changes, to lie over head_base. Use `uv` with "
                 "THREE.TextureLoader (flipY=true) or `uvGltf` with GLTFLoader textures (flipY=false).",
        "cells": face["cells"],
    }, indent=2) + "\n")
    print("face cells:", face["used"])
    print("edit colour drift corrected (RGB):", face["drift"])

    neutral = compose(parts, atlas, face["cells"])
    full = fit(neutral, (606, 1040), 24, 24, 18)
    bust_crop = neutral.crop((160, 120, 880, 876))
    k = min(606 / bust_crop.width, 636 / bust_crop.height)
    bust_crop = resize(bust_crop, (round(bust_crop.width * k), round(bust_crop.height * k)))
    bust = Image.new("RGBA", (606, 636), (0, 0, 0, 0))
    bust.alpha_composite(bust_crop, ((606 - bust_crop.width) // 2, 636 - bust_crop.height))
    def showing(*names):
        """The edits whose pixels show in a picture with these face cells."""
        used = sorted({face["used"][cell] for cell in names} - {"neutral"})
        return {f"ge-chan-{edit}.png": made[edit] for edit in used}

    stills = {
        "ge-chan-full": (full, "2x full-body still, rest pose", {}),
        "ge-chan-bust": (bust, "2x head-and-shoulders still for dialogue and tip cards", {}),
        "ge-chan-full-cheer": (fit(compose(parts, atlas, face["cells"], **CHEER), (606, 1040), 24, 24, 18),
                               "2x cheering still", showing(CHEER["eyes"], CHEER["mouth"])),
        "ge-chan-full-worried": (fit(compose(parts, atlas, face["cells"], **WORRIED), (606, 1040), 24, 24, 18),
                                 "2x worried still", showing(WORRIED["eyes"], WORRIED["mouth"])),
    }
    for name, (im, purpose, shows) in stills.items():
        save_still(im, out / f"cast/{name}.webp")
        note(provenance, name, source, purpose, shows)
    note(provenance, "ge-chan-puppet", source,
         "Layered 2D puppet atlas and face atlas for the live Ge-chan on the trail and the stage", showing(*CELLS))

    if debug:
        debug.mkdir(parents=True, exist_ok=True)
        wave = {"body": (-5.0, -2.5), "head": (0.0, 5.0), "arms": (-10.0, 70.0), "sprouts": (-6.0, 8.0), "charm": -9.0}
        hop = {"eyes": "eye-happy", "mouth": "mouth-open", "body": (-30.0, 0.0), "arms": (-30.0, 30.0), "legs": (-12.0, 12.0)}
        poses = [("rest", {}), ("wave", wave), ("cheer", CHEER), ("worried", WORRIED), ("hop", hop),
                 *[(n, {"eyes": n}) for n in CELLS if n.startswith("eye-")],
                 *[(n, {"mouth": n}) for n in CELLS if n.startswith("mouth-")]]
        for name, pose in poses:
            compose(parts, atlas, face["cells"], **pose).save(debug / f"{name}.png")


def pack_still(name: str, art: Path, out: Path, provenance: Path, said) -> None:
    full_size, bust_height = {"a-zhu": ((280, 520), 294), "xiao-deng": ((360, 384), 378)}[name]
    full = fit(key_magenta(art / f"{name}.png"), full_size, 2, 1, 1)
    save_still(full, out / f"cast/{name}-full.webp")
    # The bust is the top of the full figure.
    save_still(full.crop((0, 0, full_size[0], bust_height)), out / f"cast/{name}-bust.webp")
    note(provenance, name, said(f"{name}.png"), "Full and bust stills")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("cast", nargs="*", default=["ge-chan", "a-zhu", "xiao-deng"])
    parser.add_argument("--art", type=Path, default=ART)
    parser.add_argument("--out", type=Path, default=REPO / "public/world")
    parser.add_argument("--provenance", type=Path, default=PROVENANCE)
    parser.add_argument("--debug", type=Path)
    args = parser.parse_args()
    for folder in (args.out / "cast", args.out / "models", args.provenance):
        folder.mkdir(parents=True, exist_ok=True)
    said = notes(args.art)
    for name in args.cast or ["ge-chan", "a-zhu", "xiao-deng"]:
        if name == "ge-chan":
            pack_ge_chan(args.art, args.out, args.provenance, args.debug, said)
        else:
            pack_still(name, args.art, args.out, args.provenance, said)
        print("packed", name)


if __name__ == "__main__":
    main()
