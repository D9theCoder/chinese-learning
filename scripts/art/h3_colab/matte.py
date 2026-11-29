# Runs on the Colab VM after generate.py. For every picture in /content/out:
# - "cut" and "sheet" jobs get their plain background removed with rembg's
#   birefnet-general (MIT), saved as RGBA to /content/cut/NAME.png, with the
#   background colour taken back out of the soft edge pixels;
# - every picture is also saved as a small raw archive, /content/raw/NAME.webp.
# Skips what it has already done.
#     pip install -q "rembg[gpu]" && python -u /content/matte.py [NAME ...] [--cpu]
# Names limit the run to those pictures. --cpu leaves the GPU to a generate.py that
# is still running.
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from rembg import new_session, remove

out, cut, raw = Path("/content/out"), Path("/content/cut"), Path("/content/raw")
cut.mkdir(exist_ok=True)
raw.mkdir(exist_ok=True)
only = {arg for arg in sys.argv[1:] if not arg.startswith("--")}
session = new_session("birefnet-general", providers=["CPUExecutionProvider"] if "--cpu" in sys.argv else None)


def ground_colour(rgb: np.ndarray) -> np.ndarray:
    """The plain background's colour: the median of a thin frame round the picture."""
    edge = max(4, rgb.shape[0] // 100)
    frame = np.concatenate([rgb[:edge].reshape(-1, 3), rgb[-edge:].reshape(-1, 3), rgb[:, :edge].reshape(-1, 3), rgb[:, -edge:].reshape(-1, 3)])
    return np.median(frame, axis=0)


def matte(image: Image.Image) -> Image.Image:
    rgb = np.asarray(image.convert("RGB"), dtype=np.float32)
    alpha = np.asarray(remove(image.convert("RGB"), session=session, only_mask=True), dtype=np.float32) / 255.0
    back = ground_colour(rgb)
    # observed = a * colour + (1 - a) * back, solved for colour where the pixel is part see-through.
    soft = np.clip(alpha, 0.35, 1.0)[..., None]
    colour = np.clip((rgb - (1.0 - soft) * back) / soft, 0, 255)
    alpha = np.where(alpha < 0.04, 0.0, alpha)
    return Image.fromarray(np.dstack([colour, alpha * 255.0]).round().astype(np.uint8), "RGBA")


for source in sorted(out.glob("*.png")):
    name = source.stem
    note = out / f"{name}.png.json"
    if not note.exists() or (only and name not in only):
        continue
    kind = json.loads(note.read_text())["job"].get("kind", "plate")
    stamp = source.stat().st_mtime
    archive, sprite = raw / f"{name}.webp", cut / f"{name}.png"
    image = None
    if not archive.exists() or archive.stat().st_mtime < stamp:
        image = Image.open(source).convert("RGB")
        image.save(archive, quality=92, method=4)
    if kind in ("cut", "sheet") and (not sprite.exists() or sprite.stat().st_mtime < stamp):
        image = image or Image.open(source).convert("RGB")
        matte(image).save(sprite)
        print(name, "cut", flush=True)
print("MATTED", len(list(cut.glob("*.png"))), "of", len(list(out.glob("*.png"))))
