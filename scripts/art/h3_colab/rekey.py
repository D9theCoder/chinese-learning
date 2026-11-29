"""Cut a sprite again by its flat background colour, where the matting model lost parts.

    python3 scripts/art/h3_colab/rekey.py ART_DIR NAME[:QUADRANT] ...

The pictures stand on one flat colour, so whatever differs from it is the object.
QUADRANT (1 to 4, reading order) works on one object of a sheet only. The key only
adds to the matte, never takes away. Used where birefnet dropped a whole tree or
the middle of a bamboo clump, and where it left half a water base ragged.
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image


def key(rgb: np.ndarray, back: np.ndarray) -> np.ndarray:
    distance = np.abs(rgb - back).max(axis=-1)
    alpha = np.clip((distance - 10.0) / 24.0, 0.0, 1.0)
    soft = np.clip(alpha, 0.35, 1.0)[..., None]
    colour = np.clip((rgb - (1.0 - soft) * back) / soft, 0, 255)
    return np.dstack([colour, alpha * 255.0]).round().astype(np.uint8)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("art", type=Path)
    parser.add_argument("names", nargs="+")
    args = parser.parse_args()
    for entry in args.names:
        name, _, quadrant = entry.partition(":")
        rgb = np.asarray(Image.open(args.art / "raw" / f"{name}.webp").convert("RGB"), dtype=np.float32)
        edge = max(4, rgb.shape[0] // 100)
        frame = np.concatenate([rgb[:edge].reshape(-1, 3), rgb[-edge:].reshape(-1, 3), rgb[:, :edge].reshape(-1, 3), rgb[:, -edge:].reshape(-1, 3)])
        keyed = key(rgb, np.median(frame, axis=0))
        target = args.art / "cut" / f"{name}.png"
        cut = np.asarray(Image.open(target).convert("RGBA")).copy()
        box = (slice(None), slice(None))
        if quadrant:
            half_h, half_w = rgb.shape[0] // 2, rgb.shape[1] // 2
            row, column = divmod(int(quadrant) - 1, 2)
            box = (slice(row * half_h, (row + 1) * half_h), slice(column * half_w, (column + 1) * half_w))
        # Only add back what was dropped: walls the colour of the ground must stay solid.
        more = np.zeros(cut.shape[:2], dtype=bool)
        more[box] = keyed[box][..., 3] > cut[box][..., 3]
        cut[more] = keyed[more]
        Image.fromarray(cut, "RGBA").save(target)
        print(entry, "keyed")


if __name__ == "__main__":
    main()
