"""Render each planet's still (thumbnail and no-WebGL fallback) from its map.

An orthographic view of the same globe the world stage draws
(components/express/world/stage/globes.ts): the equirectangular surface map
turned by the planet's tilt and resting spin, the same sun from the upper
left, a soft terminator, relief, water glint and the atmosphere at the limb. Clouds, night lights
and rings are left to the live globe.

    python3 scripts/art/planet_stills.py [path/to/express-art-inbox/planets]

Needs Pillow and numpy. Writes public/world/planets/<id>-still.webp (256px).
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCE = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent / "express-art-inbox" / "planets"
OUT = ROOT / "public" / "world" / "planets"
SIZE = 256
SUPER = 3

# Mirrors `globes` in components/express/world/stage/biomes.ts.
LOOKS = {
    "hsk-1": ("#8fe0bf", -0.32),
    "hsk-2": ("#c6e8a8", 0.22),
    "hsk-3": ("#94d2ff", -0.14),
    "hsk-4": ("#e2cf9c", 0.4),
    "hsk-5": ("#ffc3d9", -0.24),
    "hsk-6": ("#c9d5ff", 0.1),
}
SUN = np.array([-0.55, 0.45, 0.7])
SUN /= np.linalg.norm(SUN)


def phase_of(planet_id: str) -> float:
    h = 0
    for char in planet_id:
        h = (h * 31 + ord(char)) % 997
    return h / 997 * math.pi * 2


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def rot_x(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def rot_z(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def render(planet_id: str) -> Image.Image:
    atmos_hex, tilt = LOOKS[planet_id]
    atmos = np.array([int(atmos_hex[i : i + 2], 16) / 255 for i in (1, 3, 5)])
    surface = np.asarray(Image.open(SOURCE / f"{planet_id}-equirect.png").convert("RGB"), dtype=np.float32) / 255
    mh, mw, _ = surface.shape
    n = SIZE * SUPER
    coords = (np.arange(n) + 0.5) / n * 2 - 1
    px, py = np.meshgrid(coords, -coords)
    r2 = px * px + py * py
    inside = r2 <= 1
    z = np.sqrt(np.clip(1 - r2, 0, 1))
    normal = np.stack([px, py, z], axis=-1)
    # View to planet: the transpose of Rx(0.32) @ Rz(tilt), then the resting spin.
    orient = (rot_x(0.32) @ rot_z(tilt)).T
    body = normal @ orient.T
    a = phase_of(planet_id)
    c, s = math.cos(a), math.sin(a)
    qx = c * body[..., 0] + s * body[..., 2]
    qy = body[..., 1]
    qz = -s * body[..., 0] + c * body[..., 2]
    u = np.arctan2(qz, qx) / (2 * math.pi) + 0.5
    v = np.arcsin(np.clip(qy, -1, 1)) / math.pi + 0.5
    # Image rows run from the north pole down.
    xs = np.clip((u * mw).astype(int), 0, mw - 1)
    ys = np.clip(((1 - v) * mh).astype(int), 0, mh - 1)
    albedo = surface[ys, xs]

    def tone(c):
        return c @ np.array([0.299, 0.587, 0.114])

    # Relief from the map's light and dark, as the live globe shades it. The
    # live shader steps one texel of the 512px map.
    east = np.stack([-qz, np.zeros_like(qz), qx], axis=-1) + np.array([1e-4, 0, 0])
    east /= np.linalg.norm(east, axis=-1, keepdims=True)
    q = np.stack([qx, qy, qz], axis=-1)
    north = np.cross(east, q)

    def to_view(v):
        back = np.stack([c * v[..., 0] - s * v[..., 2], v[..., 1], s * v[..., 0] + c * v[..., 2]], axis=-1)
        return back @ orient

    step_x, step_y = mw // 512 or 1, mh // 256 or 1
    here = tone(albedo)
    rise_east = tone(surface[ys, (xs + step_x) % mw]) - here
    rise_north = tone(surface[np.clip(ys - step_y, 0, mh - 1), xs]) - here
    bumped = normal - (to_view(east) * rise_east[..., None] + to_view(north) * rise_north[..., None]) * (1.6 * z)[..., None]
    bumped /= np.linalg.norm(bumped, axis=-1, keepdims=True)

    ndl = normal @ SUN
    lit = bumped @ SUN
    light = 0.78 * smoothstep(-0.2, 0.55, lit) + 0.22 * smoothstep(0.02, 0.1, lit)
    col = albedo * (0.06 + 1.02 * light)[..., None]
    dusk = np.exp(-(((ndl - 0.08) * 4.5) ** 2))
    col += albedo * np.array([0.55, 0.24, 0.06]) * (dusk * 0.7)[..., None]
    water = smoothstep(0.02, 0.16, (albedo[..., 1] + albedo[..., 2]) * 0.5 - albedo[..., 0]) * (1 - smoothstep(0.42, 0.7, here))
    half = SUN + np.array([0, 0, 1])
    shine = np.clip(normal @ (half / np.linalg.norm(half)), 0, 1)
    col += np.array([1.0, 0.93, 0.8]) * ((shine**60 * 0.5 + shine**12 * 0.1) * water)[..., None]
    fres = (1 - z) ** 2.4
    col += atmos * (fres * (0.1 + 0.85 * smoothstep(-0.35, 0.6, ndl)))[..., None]
    edge_line = smoothstep(0.93, 0.995, np.sqrt(r2)) * smoothstep(-0.1, 0.5, ndl)
    col += (atmos * 0.45 + 0.55) * (edge_line * 0.42)[..., None]
    rgba = np.concatenate([np.clip(col, 0, 1), inside[..., None].astype(np.float32)], axis=-1)
    rgba[~inside, :3] = 0
    image = Image.fromarray((rgba * 255).round().astype(np.uint8), "RGBA")
    return image.resize((SIZE, SIZE), Image.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for planet_id in LOOKS:
        target = OUT / f"{planet_id}-still.webp"
        render(planet_id).save(target, quality=86, method=6)
        print(f"{target.relative_to(ROOT)} {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
