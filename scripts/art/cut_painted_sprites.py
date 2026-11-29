"""Cut painted sprite sheets drawn on a flat key colour into trimmed RGBA sprites.

The image model returns no real transparency, so each sheet is painted on pure
magenta (#FF00FF), or pure green (#00FF00) for art that has red, pink or violet in
it, or pure blue (#0000FF) for art that has both.
This keys that colour out with a soft edge, removes the spill left on outlines,
and splits the sheet into its separate objects, listed left to right, top to
bottom.

    python3 scripts/art/cut_painted_sprites.py SHEET.png OUT_DIR [name ...]

    python3 scripts/art/cut_painted_sprites.py SHEET.png OUT_DIR --foliage willow house willow

Names are given to the objects in reading order; unnamed ones are numbered.
--foliage takes a comma-separated list of names whose leaves need their tint capped
(magenta sheets only). --key green or --key blue keys such a sheet. --grid 2x2 takes everything in
each cell of an evenly laid sheet as one sprite (for clusters with loose pieces).
"""

import json
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

# A pixel's "keyness" is how far it leans to the key colour: for magenta, red and
# blue both above green; for green, green above both.
KEYS = {"magenta": (255.0, 0.0, 255.0), "green": (0.0, 255.0, 0.0), "blue": (0.0, 0.0, 255.0)}
KEY_FULL = 150.0  # at or above this the pixel is background
KEY_NONE = 60.0  # at or below this the pixel is the object
TINTED = 8.0  # above this, a pixel near the background carries some of it
REACH = 12  # how far into the object, in pixels, the background can tint


def box_blur(channel: np.ndarray, radius: int) -> np.ndarray:
    """Mean over a square window, using a summed-area table."""
    padded = np.pad(channel.astype(np.float64), ((radius + 1, radius), (radius + 1, radius)), mode="edge")
    table = padded.cumsum(axis=0).cumsum(axis=1)
    d = 2 * radius + 1
    total = table[d:, d:] - table[:-d, d:] - table[d:, :-d] + table[:-d, :-d]
    return (total / (d * d)).astype(np.float32)


def grow(mask: np.ndarray, reach: int) -> np.ndarray:
    """The mask, widened by `reach` pixels."""
    image = Image.fromarray((mask * 255).astype(np.uint8))
    return np.asarray(image.filter(ImageFilter.MaxFilter(2 * reach + 1))) > 0


def clamp_foliage(rgba: np.ndarray) -> None:
    """Leaves are never redder or bluer than they are green near the background.

    Olive blended with magenta turns mauve, which no colour test can tell from a
    real red, so this runs only on sprites named with --foliage.
    """
    near = grow(rgba[..., 3] < 250, REACH * 2)
    green = rgba[..., 1].astype(np.float32)
    for channel, limit in ((0, 1.04), (2, 0.9)):
        capped = np.minimum(rgba[..., channel], green * limit)
        rgba[..., channel][near] = capped[near].astype(np.uint8)


def keyness(colour: np.ndarray, key: str) -> np.ndarray:
    r, g, b = colour[..., 0], colour[..., 1], colour[..., 2]
    if key == "magenta":
        return np.minimum(r, b) - g
    return g - np.maximum(r, b) if key == "green" else b - np.maximum(r, g)


def key_out(rgb: np.ndarray, key: str) -> np.ndarray:
    """Return an RGBA array with the key colour removed.

    The sheets arrive as JPEG, and fine detail (leaf tips, tassels) is painted as
    a blend with the background. For every tinted pixel near the background, the
    true colour is estimated from the clean pixels around it, and the opacity is
    how far the pixel sits between the background and that colour.
    """
    colour = rgb.astype(np.float32)
    backdrop = np.array(KEYS[key], dtype=np.float32)
    lean = keyness(colour, key)
    alpha = np.clip((KEY_FULL - lean) / (KEY_FULL - KEY_NONE), 0.0, 1.0)
    # Pockets between leaves never reach full magenta, so they count as sources too.
    near = grow(lean >= KEY_NONE, REACH)
    tinted = near & (lean > TINTED) & (lean < KEY_FULL)

    clean = ((lean <= TINTED) & (alpha > 0.999)).astype(np.float32)
    estimate = np.zeros_like(colour)
    missing = tinted.copy()
    for radius in (4, 10, 24, 64):
        weight = box_blur(clean, radius)
        found = missing & (weight > 0.02)
        for channel in range(3):
            mean = box_blur(colour[..., channel] * clean, radius)
            estimate[..., channel][found] = mean[found] / weight[found]
        missing &= ~found

    solved = tinted & ~missing
    towards = estimate - backdrop
    share = ((colour - backdrop) * towards).sum(axis=-1) / np.maximum((towards**2).sum(axis=-1), 1.0)
    alpha[solved] = np.clip(share[solved], 0.0, 1.0)
    # Keep the pixel's own brightness where it can be trusted, with the clean hue.
    luma = np.array([0.299, 0.587, 0.114], dtype=np.float32)
    unmixed = (colour - (1.0 - alpha[..., None]) * backdrop) / np.maximum(alpha[..., None], 0.25)
    gain = np.clip(np.clip(unmixed, 0, 255) @ luma / np.maximum(estimate @ luma, 1.0), 0.6, 1.4)
    gain = np.where(alpha > 0.5, gain, 1.0)
    colour[solved] = (estimate * gain[..., None])[solved]

    alpha[lean >= KEY_FULL] = 0.0
    return np.clip(np.dstack([colour, alpha * 255.0]), 0, 255).astype(np.uint8)


def components(mask: np.ndarray, step: int, min_area: int) -> list[tuple[int, int, int, int]]:
    """Bounding boxes of connected opaque areas, found on a coarse copy of the mask."""
    h, w = mask.shape
    small = mask[: h - h % step, : w - w % step].reshape(h // step, step, w // step, step).any(axis=(1, 3))
    seen = np.zeros_like(small, dtype=bool)
    boxes = []
    for y, x in zip(*np.nonzero(small)):
        if seen[y, x]:
            continue
        seen[y, x] = True
        queue = deque([(y, x)])
        x0 = x1 = x
        y0 = y1 = y
        area = 0
        while queue:
            cy, cx = queue.popleft()
            area += 1
            x0, x1, y0, y1 = min(x0, cx), max(x1, cx), min(y0, cy), max(y1, cy)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < small.shape[0] and 0 <= nx < small.shape[1] and small[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        queue.append((ny, nx))
        if area * step * step >= min_area:
            boxes.append((int(x0) * step, int(y0) * step, min(w, int(x1 + 1) * step), min(h, int(y1 + 1) * step)))
    return boxes


def reading_order(boxes: list[tuple[int, int, int, int]]) -> list[tuple[int, int, int, int]]:
    """Sort into rows (boxes whose centres overlap vertically), then left to right."""
    rows: list[list[tuple[int, int, int, int]]] = []
    for box in sorted(boxes, key=lambda b: (b[1] + b[3]) / 2):
        centre = (box[1] + box[3]) / 2
        for row in rows:
            if min(b[1] for b in row) <= centre <= max(b[3] for b in row):
                row.append(box)
                break
        else:
            rows.append([box])
    return [box for row in rows for box in sorted(row, key=lambda b: b[0])]


def main() -> None:
    args = sys.argv[1:]
    foliage: set[str] = set()
    if "--foliage" in args:
        at = args.index("--foliage")
        foliage = set(args[at + 1].split(","))
        del args[at : at + 2]
    grid = None
    if "--grid" in args:
        at = args.index("--grid")
        grid = tuple(int(n) for n in args[at + 1].split("x"))
        del args[at : at + 2]
    key = "magenta"
    if "--key" in args:
        at = args.index("--key")
        key = args[at + 1]
        del args[at : at + 2]
    if len(args) < 2 or key not in KEYS:
        sys.exit(__doc__)
    sheet, out_dir, names = Path(args[0]), Path(args[1]), args[2:]
    rgba = key_out(np.asarray(Image.open(sheet).convert("RGB")), key)
    out_dir.mkdir(parents=True, exist_ok=True)
    solid = rgba[..., 3] > 24
    # Objects smaller than a thousandth of the sheet are stray specks.
    if grid:
        columns, rows = grid
        height, width = solid.shape
        boxes = []
        for row in range(rows):
            for column in range(columns):
                x0, x1 = column * width // columns, (column + 1) * width // columns
                y0, y1 = row * height // rows, (row + 1) * height // rows
                boxes.append((x0, y0, x1, y1))
    else:
        boxes = reading_order(components(solid, step=4, min_area=solid.size // 1000))
    report = []
    for index, (x0, y0, x1, y1) in enumerate(boxes):
        name = names[index] if index < len(names) else f"item-{index + 1}"
        cell = rgba[y0:y1, x0:x1].copy()
        if name in foliage:
            clamp_foliage(cell)
        ys, xs = np.nonzero(cell[..., 3] > 8)
        piece = Image.fromarray(cell[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1], "RGBA")
        piece.save(out_dir / f"{name}.png")
        report.append({"name": name, "size": piece.size, "sheet_box": [x0, y0, x1, y1]})
    print(json.dumps(report))


if __name__ == "__main__":
    main()
