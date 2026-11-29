"""Pack the painted Lantern Haven sprites into the atlas the PixiJS trail loads.

CUT_DIR holds the sprites cut by cut_painted_sprites.py, one PNG per name in
SPRITES (a missing "still" sprite is taken from public/world/cast instead). It
also holds ground.png, the seamless ground tile, and path.png, the cut path
strip.

    python3 scripts/art/pack_painted_atlas.py CUT_DIR

Writes public/world/painted/lantern-haven/: atlas.webp and atlas.json (a PixiJS
spritesheet at two texels per CSS pixel, with each frame's anchor), ground.webp
and path.webp.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/world/painted/lantern-haven"
SCALE = 2  # atlas texels per CSS pixel; the stage caps its pixel ratio at 1.5
ATLAS_WIDTH = 1024
GAP = 2

# name: (width in CSS px, anchor as fractions of the frame, lantern lights as
# fractions of the frame). The anchor is where the thing stands on the ground
# (a pad's anchor is the middle of its top disc), and is what depth sorting uses.
SPRITES: dict[str, tuple[int, tuple[float, float], list[tuple[float, float]]]] = {
    "pad": (76, (0.5, 0.38), []),
    "platform": (184, (0.5, 0.38), []),
    "post_lit": (28, (0.24, 0.97), [(0.74, 0.45)]),
    "post_unlit": (28, (0.24, 0.97), []),
    "house": (150, (0.5, 0.8), [(0.05, 0.53), (0.5, 0.68), (0.95, 0.51)]),
    "willow": (128, (0.49, 0.96), []),
    "gate": (230, (0.54, 0.9), [(0.18, 0.31), (0.37, 0.38), (0.83, 0.23), (0.92, 0.32), (0.81, 0.36), (0.05, 0.53), (0.18, 0.59), (0.32, 0.54)]),
    "boss": (84, (0.5, 0.98), []),
    "boss_defeated": (84, (0.5, 0.98), []),
}
# Stand-ins until their painted versions exist.
STAND_INS = {"platform": "pad"}
STILLS = {"boss": "boss-hsk1.webp", "boss_defeated": "boss-hsk1-defeated.webp"}


def source(cut: Path, name: str) -> Image.Image:
    for candidate in (cut / f"{name}.png", cut / f"{STAND_INS.get(name, name)}.png"):
        if candidate.exists():
            return Image.open(candidate).convert("RGBA")
    if name in STILLS:
        still = Image.open(ROOT / "public/world/cast" / STILLS[name]).convert("RGBA")
        return still.crop(still.getchannel("A").getbbox())
    sys.exit(f"missing sprite: {cut / (name + '.png')}")


def seamless(tile: Image.Image, margin: int = 96) -> Image.Image:
    """Fade the tile's edges into a half-offset copy, whose own edges wrap exactly."""
    pixels = np.asarray(tile, dtype=np.float32)
    height, width = pixels.shape[:2]
    offset = np.roll(pixels, (height // 2, width // 2), axis=(0, 1))

    def edge(length: int) -> np.ndarray:
        at = np.arange(length)
        return np.clip(1.0 - np.minimum(at, length - 1 - at) / margin, 0.0, 1.0)

    weight = np.maximum(edge(height)[:, None], edge(width)[None, :])[..., None]
    return Image.fromarray((pixels * (1 - weight) + offset * weight).round().astype(np.uint8))


def calm(tile: Image.Image, keep: float = 0.4, radius: int = 40) -> Image.Image:
    """Flatten the tile's large light and dark patches, which show as a repeating pattern."""
    width, height = tile.size
    around = Image.new("RGB", (width * 3, height * 3))
    for x in range(3):
        for y in range(3):
            around.paste(tile, (x * width, y * height))
    soft = around.filter(ImageFilter.GaussianBlur(radius)).crop((width, height, width * 2, height * 2))
    pixels, patches = np.asarray(tile, dtype=np.float32), np.asarray(soft, dtype=np.float32)
    mean = patches.mean(axis=(0, 1))
    return Image.fromarray(np.clip(pixels - (1 - keep) * (patches - mean), 0, 255).round().astype(np.uint8))


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    cut = Path(sys.argv[1])
    scaled = {}
    for name, (width, _, _) in SPRITES.items():
        image = source(cut, name)
        size = (width * SCALE, round(image.height * width * SCALE / image.width))
        scaled[name] = image.resize(size, Image.Resampling.LANCZOS)

    # Shelves, tallest first.
    places: dict[str, tuple[int, int]] = {}
    x = y = shelf = 0
    for name, image in sorted(scaled.items(), key=lambda item: -item[1].height):
        if x + image.width > ATLAS_WIDTH:
            x, y, shelf = 0, y + shelf + GAP, 0
        places[name] = (x, y)
        x += image.width + GAP
        shelf = max(shelf, image.height)
    atlas = Image.new("RGBA", (ATLAS_WIDTH, y + shelf))

    frames, lights = {}, {}
    for name, image in scaled.items():
        atlas.paste(image, places[name])
        _, anchor, lamps = SPRITES[name]
        box = {"x": places[name][0], "y": places[name][1], "w": image.width, "h": image.height}
        size = {"w": image.width, "h": image.height}
        frames[name] = {
            "frame": box,
            "sourceSize": size,
            "spriteSourceSize": {"x": 0, "y": 0, **size},
            "anchor": {"x": anchor[0], "y": anchor[1]},
        }
        if lamps:
            # CSS px from the anchor, so a light is placed without knowing the frame.
            lights[name] = [
                [round((lx - anchor[0]) * image.width / SCALE, 1), round((ly - anchor[1]) * image.height / SCALE, 1)]
                for lx, ly in lamps
            ]

    OUT.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT / "atlas.webp", quality=88, method=6)
    meta = {"image": "atlas.webp", "scale": str(SCALE), "size": {"w": atlas.width, "h": atlas.height}}
    (OUT / "atlas.json").write_text(json.dumps({"frames": frames, "meta": meta, "lights": lights}, indent=1) + "\n")
    calm(seamless(Image.open(cut / "ground.png").convert("RGB"))).save(OUT / "ground.webp", quality=82, method=6)
    path = Image.open(cut / "path.png").convert("RGBA")
    path.resize((512, round(path.height * 512 / path.width)), Image.Resampling.LANCZOS).save(OUT / "path.webp", quality=86, method=6)
    for file in sorted(OUT.iterdir()):
        print(f"{file.name}: {file.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
