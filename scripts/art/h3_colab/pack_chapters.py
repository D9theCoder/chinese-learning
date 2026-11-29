"""Pack the generated chapter art into what the stage loads.

    python3 scripts/art/h3_colab/pack_chapters.py ART_DIR [--world hsk-1 ...]

ART_DIR holds what came back from Colab: cut/NAME.png (matted sprites and
sheets), raw/NAME.webp (every picture) and, for Lantern Haven's first set,
lantern-haven/ (the earlier painted atlas, ground and path) and qwen/boss*.png.
NAME is <world>__<chapter or shared>__<asset>, as jobs.py names it.

Writes public/world/painted/<world>/:
    shared/  atlas.{webp,json}, path.webp, water.webp, map.{webp,json}
    <rNN>/   atlas.{webp,json}, ground.webp, backdrop.webp, boss*.webp
Atlases are PixiJS spritesheets at two texels per CSS px, each frame with its
anchor (where the thing stands) and any lantern lights.
"""

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
from cut_painted_sprites import components, key_out  # noqa: E402

OUT = ROOT / "public/world/painted"
SCALE = 2
GAP = 2
CHAPTERS = [f"r{i:02d}" for i in range(1, 16)]
# Of the first Lantern Haven set: what the whole world shares, and what is the Hello Gate's own.
LANTERN_SHARED = ("pad", "platform", "post_lit", "post_unlit", "rock", "tuft", "flowers", "pebbles", "bush", "fence", "stone_lantern", "barrels")
LANTERN_FIRST = ("gate", "house", "house2", "stall", "willow", "bamboo", "bridge", "pond", "boss", "boss_defeated")


def seamless(tile: Image.Image, margin: int = 96) -> Image.Image:
    """Fade the tile's edges into a half-shifted copy, whose own edges wrap exactly.

    One axis at a time: a copy shifted on both has its middle seams inside the
    other axis's edge band, which showed as hard lines in the water.
    """
    pixels = np.asarray(tile, dtype=np.float32)
    for axis in (1, 0):
        length = pixels.shape[axis]
        at = np.arange(length)
        weight = np.clip(1.0 - np.minimum(at, length - 1 - at) / margin, 0.0, 1.0)
        weight = weight[None, :, None] if axis == 1 else weight[:, None, None]
        pixels = pixels * (1 - weight) + np.roll(pixels, length // 2, axis=axis) * weight
    return Image.fromarray(pixels.round().astype(np.uint8))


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


class Sprite:
    """One atlas frame: the picture at SCALE, its anchor, and lights in CSS px from the anchor."""

    def __init__(self, image: Image.Image, anchor: tuple[float, float], lights: list | None = None):
        self.image, self.anchor, self.lights = image, anchor, lights or []


def bounds(image: Image.Image) -> tuple[int, int, int, int]:
    """The box round everything that is not see-through."""
    ys, xs = np.nonzero(np.asarray(image.getchannel("A")) > 12)
    if not len(xs):
        return (0, 0, image.width, image.height)
    return (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)


def trim(image: Image.Image) -> Image.Image:
    return image.crop(bounds(image))


def fit(image: Image.Image, width: float, height: float) -> Image.Image:
    """Scaled to fit `width` by `height` CSS px (stored at SCALE)."""
    ratio = min(width * SCALE / image.width, height * SCALE / image.height)
    size = (max(1, round(image.width * ratio)), max(1, round(image.height * ratio)))
    return image.resize(size, Image.Resampling.LANCZOS)


def quadrants(image: Image.Image) -> list[Image.Image]:
    """The four objects of a two by two sheet, in reading order, each trimmed."""
    pixels = np.asarray(image)
    solid = pixels[..., 3] > 40
    height, width = solid.shape
    found: list[list[tuple[int, int, int, int]]] = [[], [], [], []]
    for x0, y0, x1, y1 in components(solid, step=4, min_area=solid.size // 4000):
        column, row = int((x0 + x1) / 2 >= width / 2), int((y0 + y1) / 2 >= height / 2)
        found[row * 2 + column].append((x0, y0, x1, y1))
    out = []
    for index, boxes in enumerate(found):
        if not boxes:
            raise ValueError(f"sheet quadrant {index + 1} is empty")
        box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
        out.append(trim(image.crop(box)))
    return out


def disc_anchor(image: Image.Image) -> tuple[float, float]:
    """The middle of a disc's top face: the first row, from the top, as wide as the disc."""
    solid = np.asarray(image.getchannel("A")) > 128
    widths = solid.sum(axis=1)
    row = int(np.argmax(widths >= widths.max() * 0.965))
    return (0.5, round(min(0.55, row / max(1, image.height)), 3))


def write_atlas(folder: Path, name: str, sprites: dict[str, Sprite], width: int = 1024) -> None:
    places: dict[str, tuple[int, int]] = {}
    x = y = shelf = 0
    width = max(width, max(s.image.width for s in sprites.values()))
    for key, sprite in sorted(sprites.items(), key=lambda item: -item[1].image.height):
        if x + sprite.image.width > width:
            x, y, shelf = 0, y + shelf + GAP, 0
        places[key] = (x, y)
        x += sprite.image.width + GAP
        shelf = max(shelf, sprite.image.height)
    atlas = Image.new("RGBA", (width, y + shelf))
    frames, lights = {}, {}
    for key, sprite in sprites.items():
        image = sprite.image
        atlas.paste(image, places[key])
        size = {"w": image.width, "h": image.height}
        frames[key] = {
            "frame": {"x": places[key][0], "y": places[key][1], **size},
            "sourceSize": size,
            "spriteSourceSize": {"x": 0, "y": 0, **size},
            "anchor": {"x": sprite.anchor[0], "y": sprite.anchor[1]},
        }
        if sprite.lights:
            lights[key] = sprite.lights
    folder.mkdir(parents=True, exist_ok=True)
    atlas.save(folder / f"{name}.webp", quality=86, method=6)
    meta = {"image": f"{name}.webp", "scale": str(SCALE), "size": {"w": atlas.width, "h": atlas.height}}
    (folder / f"{name}.json").write_text(json.dumps({"frames": frames, "meta": meta, "lights": lights}, separators=(",", ":")) + "\n")


def save_webp(image: Image.Image, path: Path, quality: int = 82) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, quality=quality, method=6)


def tile(image: Image.Image, size: int) -> Image.Image:
    """A ground or water texture that wraps without a seam or a repeating patch."""
    return calm(seamless(image.convert("RGB").resize((size * 2, size * 2), Image.Resampling.LANCZOS))).resize((size, size), Image.Resampling.LANCZOS)


def road(image: Image.Image) -> Image.Image:
    """The path strip, 512 by 294: the middle of the texture, wrapping along, with soft ragged edges."""
    side = image.width
    band = image.convert("RGB").crop((0, side // 4, side, side // 4 + round(side * 294 / 512))).resize((512, 294), Image.Resampling.LANCZOS)
    pixels = np.asarray(band, dtype=np.float32)
    rolled = np.roll(pixels, 256, axis=1)
    at = np.arange(512)
    weight = np.clip(1.0 - np.minimum(at, 511 - at) / 64, 0.0, 1.0)[None, :, None]
    pixels = pixels * (1 - weight) + rolled * weight
    # The stage samples the strip between 0.17 and 0.83 of its height: fade just inside those.
    across = np.linspace(0, 1, 294)[:, None]
    ragged = 0.018 * (np.sin(at * 2 * np.pi * 5 / 512) + np.sin(at * 2 * np.pi * 11 / 512 + 1.7))[None, :]
    near = np.minimum(across - 0.17, 0.83 - across) + ragged
    alpha = np.clip(near / 0.09, 0.0, 1.0)
    return Image.fromarray(np.dstack([pixels, alpha * 255]).round().astype(np.uint8), "RGBA")


def square(image: Image.Image, size: int = 640) -> Image.Image:
    """The boss on a square canvas, centred, standing near the bottom."""
    image = trim(image)
    room = round(size * 0.9)
    ratio = min(room / image.width, room / image.height)
    image = image.resize((round(image.width * ratio), round(image.height * ratio)), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size))
    canvas.paste(image, ((size - image.width) // 2, size - image.height - round(size * 0.04)))
    return canvas


def shadow_of(boss: Image.Image) -> Image.Image:
    """The boss's ink-violet shadow, which fights the duels, with a lavender rim."""
    pixels = np.asarray(boss, dtype=np.float32)
    rgb, alpha = pixels[..., :3], pixels[..., 3:]
    luma = (rgb @ np.array([0.299, 0.587, 0.114], dtype=np.float32)) / 255.0
    dark, light = np.array([20, 17, 38], dtype=np.float32), np.array([128, 102, 190], dtype=np.float32)
    shade = dark + (light - dark) * np.clip(luma, 0, 1)[..., None] ** 1.5
    # Whatever was brightest (eyes, flames) glows lavender.
    glow = np.clip((luma - 0.82) / 0.14, 0, 1)[..., None]
    shade = shade * (1 - glow) + np.array([222, 198, 255], dtype=np.float32) * glow
    body = Image.fromarray(np.dstack([shade, alpha]).round().astype(np.uint8), "RGBA")
    ring = boss.getchannel("A").filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(3))
    rim = Image.new("RGBA", boss.size, (159, 122, 234, 0))
    rim.putalpha(ring)
    rim.alpha_composite(body)
    return rim


class Art:
    def __init__(self, folder: Path):
        self.folder = folder

    def has(self, name: str, kind: str = "cut") -> bool:
        return (self.folder / kind / f"{name}.{'png' if kind == 'cut' else 'webp'}").exists()

    def cut(self, name: str) -> Image.Image:
        return Image.open(self.folder / "cut" / f"{name}.png").convert("RGBA")

    def raw(self, name: str) -> Image.Image:
        return Image.open(self.folder / "raw" / f"{name}.webp").convert("RGB")


def lantern_frames(art: Art) -> tuple[dict[str, Sprite], Image.Image, Image.Image]:
    """The first Lantern Haven set, taken back out of its atlas."""
    source = art.folder / "lantern-haven"
    atlas = Image.open(source / "atlas.webp").convert("RGBA")
    meta = json.loads((source / "atlas.json").read_text())
    sprites = {}
    for name, entry in meta["frames"].items():
        f = entry["frame"]
        image = atlas.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
        sprites[name] = Sprite(image, (entry["anchor"]["x"], entry["anchor"]["y"]), meta.get("lights", {}).get(name))
    return sprites, Image.open(source / "ground.webp").convert("RGB"), Image.open(source / "path.webp").convert("RGBA")


def lights_between(off: Image.Image, on: Image.Image, anchor: tuple[float, float]) -> list:
    """Where the lit marker is brighter than the unlit one, as CSS px from the anchor."""
    a, b = np.asarray(off, dtype=np.float32), np.asarray(on, dtype=np.float32)
    gain = np.clip((b[..., :3] - a[..., :3]).sum(axis=-1), 0, None) * (b[..., 3] > 128)
    strong = gain * (gain > max(60.0, np.percentile(gain, 97)))
    if strong.sum() <= 0:
        return [[0, round(-off.height * 0.7 / SCALE, 1)]]
    ys, xs = np.mgrid[0 : off.height, 0 : off.width]
    cx, cy = (xs * strong).sum() / strong.sum(), (ys * strong).sum() / strong.sum()
    return [[round((cx - anchor[0] * off.width) / SCALE, 1), round((cy - anchor[1] * off.height) / SCALE, 1)]]


def marker_pair(art: Art, world: str) -> dict[str, Sprite]:
    off, on = art.cut(f"{world}__shared__marker_off"), art.cut(f"{world}__shared__marker_on")
    if on.size != off.size:
        on = on.resize(off.size, Image.Resampling.LANCZOS)
    # One box for both, so the post does not move as it lights.
    boxes = [bounds(image) for image in (off, on)]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    off, on = fit(off.crop(box), 54, 68), fit(on.crop(box), 54, 68)
    anchor = (0.5, 0.97)
    return {"post_unlit": Sprite(off, anchor), "post_lit": Sprite(on, anchor, lights_between(off, on, anchor))}


def shared_sprites(art: Art, world: str) -> tuple[dict[str, Sprite], Image.Image]:
    pad = trim(art.cut(f"{world}__shared__pad"))
    platform = trim(art.cut(f"{world}__shared__platform"))
    sprites = {
        "pad": Sprite(fit(pad, 76, 66), disc_anchor(pad)),
        "platform": Sprite(fit(platform, 184, 170), disc_anchor(platform)),
        **marker_pair(art, world),
    }
    sizes = (("rock", 40, 38, 0.82), ("tuft", 30, 30, 0.92), ("flowers", 34, 30, 0.9), ("pebbles", 34, 24, 0.7))
    for image, (name, w, h, foot) in zip(quadrants(art.cut(f"{world}__shared__clutter")), sizes):
        sprites[name] = Sprite(fit(image, w, h), (0.5, foot))
    sizes = (("fence", 58, 46, 0.82), ("stone_lantern", 30, 46, 0.94), ("bush", 48, 44, 0.85), ("barrels", 40, 54, 0.92))
    for image, (name, w, h, foot) in zip(quadrants(art.cut(f"{world}__shared__extras")), sizes):
        sprites[name] = Sprite(fit(image, w, h), (0.5, foot))
    return sprites, road(art.raw(f"{world}__shared__path"))


def boss_stills(folder: Path, fierce: Image.Image, calm_face: Image.Image) -> None:
    fierce, calm_face = square(fierce), square(calm_face)
    save_webp(fierce, folder / "boss.webp", 86)
    save_webp(calm_face, folder / "boss-calm.webp", 86)
    save_webp(shadow_of(fierce), folder / "boss-shadow.webp", 84)


def chapter(art: Art, world: str, key: str) -> tuple[Sprite, Image.Image] | None:
    """Pack one chapter; returns its landmark and ground for the world's map."""
    prefix = f"{world}__{key}"
    folder = OUT / world / key
    needed = [(f"{prefix}__{n}", "cut") for n in ("landmark", "props", "boss", "boss_calm")] + [(f"{prefix}__ground", "raw"), (f"{prefix}__backdrop", "raw")]
    missing = [name for name, kind in needed if not art.has(name, kind)]
    if missing:
        print(f"  {world}/{key}: missing {', '.join(missing)}")
        return None
    landmark = trim(art.cut(f"{prefix}__landmark"))
    house, hut, plant, prop = quadrants(art.cut(f"{prefix}__props"))
    fierce, calm_face = trim(art.cut(f"{prefix}__boss")), trim(art.cut(f"{prefix}__boss_calm"))
    sprites = {
        "gate": Sprite(fit(landmark, 200, 215), (0.5, 0.9)),
        "house": Sprite(fit(house, 148, 150), (0.5, 0.84)),
        "house2": Sprite(fit(hut, 122, 136), (0.5, 0.84)),
        "willow": Sprite(fit(plant, 112, 132), (0.5, 0.93)),
        "bamboo": Sprite(fit(plant, 74, 92), (0.5, 0.93)),
        "stall": Sprite(fit(prop, 108, 108), (0.5, 0.84)),
        "boss": Sprite(fit(fierce, 128, 134), (0.5, 0.98)),
        "boss_defeated": Sprite(fit(calm_face, 128, 134), (0.5, 0.98)),
    }
    write_atlas(folder, "atlas", sprites)
    ground = tile(art.raw(f"{prefix}__ground"), 512)
    save_webp(ground, folder / "ground.webp", 80)
    save_webp(art.raw(f"{prefix}__backdrop").resize((1280, 1280), Image.Resampling.LANCZOS), folder / "backdrop.webp", 78)
    boss_stills(folder, fierce, calm_face)
    return Sprite(fit(landmark, 78, 74), (0.5, 0.92)), ground


def first_chapter(art: Art, sprites: dict[str, Sprite], ground: Image.Image) -> tuple[Sprite, Image.Image] | None:
    """The Hello Gate keeps its first painted set; only the backdrop is new."""
    folder = OUT / "hsk-1" / "r01"
    write_atlas(folder, "atlas", {name: sprites[name] for name in LANTERN_FIRST})
    save_webp(ground, folder / "ground.webp", 82)
    if art.has("hsk-1__r01__backdrop", "raw"):
        save_webp(art.raw("hsk-1__r01__backdrop").resize((1280, 1280), Image.Resampling.LANCZOS), folder / "backdrop.webp", 78)
    else:
        print("  hsk-1/r01: missing backdrop")
    bosses = []
    for name in ("boss", "boss_defeated"):
        # The first boss was painted on flat green.
        rgba = key_out(np.asarray(Image.open(art.folder / "qwen" / f"{name}.png").convert("RGB")), "green")
        bosses.append(Image.fromarray(rgba, "RGBA"))
    boss_stills(folder, *bosses)
    gate = sprites["gate"].image
    return Sprite(fit(gate, 78, 74), (0.54, 0.9)), ground


def world_pack(art: Art, world: str) -> None:
    print(world)
    shared = OUT / world / "shared"
    marks: dict[str, tuple[Sprite, Image.Image]] = {}
    if world == "hsk-1":
        sprites, ground, path = lantern_frames(art)
        write_atlas(shared, "atlas", {name: sprites[name] for name in LANTERN_SHARED})
        save_webp(path, shared / "path.webp", 86)
        first = first_chapter(art, sprites, ground)
        if first:
            marks["r01"] = first
    elif art.has(f"{world}__shared__pad"):
        sprites, path = shared_sprites(art, world)
        write_atlas(shared, "atlas", sprites)
        save_webp(path, shared / "path.webp", 86)
    else:
        print(f"  {world}: no shared art yet")
        return
    for key in CHAPTERS:
        if world == "hsk-1" and key == "r01":
            continue
        packed = chapter(art, world, key)
        if packed:
            marks[key] = packed
    water = f"{world}__shared__water"
    if art.has(water, "raw"):
        save_webp(tile(art.raw(water), 512), shared / "water.webp", 80)
    else:
        print(f"  {world}: missing water")
    sheet = {}
    for key, (mark, ground) in marks.items():
        sheet[f"mark-{key}"] = mark
        sheet[f"land-{key}"] = Sprite(ground.resize((256, 256), Image.Resampling.LANCZOS).convert("RGBA"), (0.5, 0.5))
    if sheet:
        write_atlas(shared, "map", sheet, width=1548)
    size = sum(f.stat().st_size for f in (OUT / world).rglob("*") if f.is_file())
    print(f"  {len(marks)} chapters, {size / 1e6:.1f} MB")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("art", type=Path)
    parser.add_argument("--world", nargs="*", default=["hsk-1", "hsk-2", "hsk-3", "hsk-4", "hsk-5"])
    args = parser.parse_args()
    for world in args.world:
        world_pack(Art(args.art), world)


if __name__ == "__main__":
    main()
