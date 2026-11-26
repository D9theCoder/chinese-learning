"""Build A-zhu (a-zhu.glb) and her face atlas procedurally in headless Blender 5.2.5 LTS.

Matches /home/kevin/coding/express-art-inbox/a-zhu/turnaround.png:
- Matte vinyl-toy chibi (~2.5 heads tall, ~1.0 m to head crown, top bun above)
- Same humanoid rig conventions as Ge-chan (18 bones, analytical weights)
- Clips: idle (2.0s), wave (1.4s), cheer (1.2s), worried (1.2s)
- Curved 0..1 UV face_eyes & face_mouth decals backed by a-zhu-face-atlas.png/.json
- Budget <= 12,000 triangles, all materials metallic=0, roughness 0.60-0.86

Run:
    ~/opt/blender-5.2.5-linux-x64/blender -b --python scripts/art/build_a_zhu.py
"""

import json
import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    catmull_rom_samples,
    clear_scene,
    count_triangles,
    export_glb,
    inspect_glb,
    join_objects,
    link_obj,
    make_bmesh_object,
    make_contact_sheet,
    make_curved_face_decal,
    make_decal_material,
    make_ellipsoid,
    make_lathe,
    make_material,
    make_swept_clump,
    render_turntable_previews,
)

OUT_GLB = "public/world/models/a-zhu.glb"
ATLAS_PNG = "public/world/models/a-zhu-face-atlas.png"
ATLAS_JSON = "public/world/models/a-zhu-face-atlas.json"
ATLAS_PROVENANCE = "docs/kanban/active/express-living-worlds-26-11-2026/provenance/models/a-zhu-face-atlas.png.json"
PREVIEW_DIR = "/home/kevin/coding/express-art-inbox/models/a-zhu"
FPS = 30

HEAD_CENTER = (0.0, 0.0, 0.785)
HEAD_RADII = (0.196, 0.182, 0.185)


def generate_a_zhu_face_atlas() -> None:
    """Create A-zhu's 1024x512 RGBA face atlas (calm warm-amber eyes & mouths) + UV JSON."""
    os.makedirs(os.path.dirname(ATLAS_PNG), exist_ok=True)
    atlas_w, atlas_h = 1024, 512
    cell_w, cell_h = 256, 128

    layout = [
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

    buf = [0.0] * (atlas_w * atlas_h * 4)

    def blend(x: int, y_top: int, r: float, g: float, b: float, a: float) -> None:
        if x < 0 or x >= atlas_w or y_top < 0 or y_top >= atlas_h or a <= 0.0:
            return
        # Blender pixel buffer is bottom-up
        y = atlas_h - 1 - y_top
        idx = (y * atlas_w + x) * 4
        oa = buf[idx + 3]
        out_a = a + oa * (1.0 - a)
        if out_a <= 1e-6:
            return
        buf[idx + 0] = (r * a + buf[idx + 0] * oa * (1.0 - a)) / out_a
        buf[idx + 1] = (g * a + buf[idx + 1] * oa * (1.0 - a)) / out_a
        buf[idx + 2] = (b * a + buf[idx + 2] * oa * (1.0 - a)) / out_a
        buf[idx + 3] = out_a

    def draw_ellipse(ox: int, oy: int, cx: float, cy: float, rx: float, ry: float, col, soft: float = 1.6) -> None:
        r, g, b, max_a = col
        x0 = max(0, int(cx - rx - soft - 2))
        x1 = min(cell_w - 1, int(cx + rx + soft + 2))
        y0 = max(0, int(cy - ry - soft - 2))
        y1 = min(cell_h - 1, int(cy + ry + soft + 2))
        for py in range(y0, y1 + 1):
            dy = (py - cy) / ry
            for px in range(x0, x1 + 1):
                dx = (px - cx) / rx
                d = math.sqrt(dx * dx + dy * dy)
                a = max(0.0, min(1.0, (1.0 - d) * min(rx, ry) / soft)) * max_a
                if a > 0.0:
                    blend(ox + px, oy + py, r, g, b, a)

    def draw_arc(ox: int, oy: int, x0: float, y0: float, xm: float, ym: float, x1: float, y1: float, thick: float, col) -> None:
        """Draw a smooth quadratic Bezier stroke inside a cell."""
        r, g, b, max_a = col
        steps = 48
        pts = []
        for s in range(steps + 1):
            t = s / steps
            mt = 1.0 - t
            px = mt * mt * x0 + 2 * mt * t * xm + t * t * x1
            py = mt * mt * y0 + 2 * mt * t * ym + t * t * y1
            pts.append((px, py))
        min_x = max(0, int(min(p[0] for p in pts) - thick - 2))
        max_x = min(cell_w - 1, int(max(p[0] for p in pts) + thick + 2))
        min_y = max(0, int(min(p[1] for p in pts) - thick - 2))
        max_y = min(cell_h - 1, int(max(p[1] for p in pts) + thick + 2))
        for py in range(min_y, max_y + 1):
            for px in range(min_x, max_x + 1):
                best_d = 1e9
                for qx, qy in pts:
                    d = math.hypot(px - qx, py - qy)
                    if d < best_d:
                        best_d = d
                a = max(0.0, min(1.0, (thick - best_d + 1.0) / 1.8)) * max_a
                if a > 0.0:
                    blend(ox + px, oy + py, r, g, b, a)

    brow_col = (0.34, 0.18, 0.10, 1.0)
    lash_col = (0.24, 0.12, 0.07, 1.0)
    sclera_col = (0.99, 0.98, 0.96, 1.0)
    iris_dark = (0.48, 0.25, 0.08, 1.0)
    iris_mid = (0.76, 0.45, 0.14, 1.0)
    iris_glow = (0.95, 0.72, 0.30, 0.92)
    pupil_col = (0.20, 0.09, 0.04, 1.0)
    mouth_line = (0.32, 0.15, 0.10, 1.0)

    def draw_open_eye_pair(ox: int, oy: int, iris_scale: float = 1.0, worried: bool = False) -> None:
        for sign in (-1, 1):
            cx = 128.0 + sign * 50.0
            cy = 72.0
            # Calm gentle arched chestnut brow
            if worried:
                draw_arc(ox, oy, cx - sign * 26, cy - 35, cx, cy - 41, cx + sign * 26, cy - 50, 3.4, brow_col)
            else:
                draw_arc(ox, oy, cx - 24, cy - 42, cx, cy - 49, cx + 24, cy - 41, 3.4, brow_col)
            # White sclera (large warm chibi eyes matching turnaround)
            draw_ellipse(ox, oy, cx, cy, 30.0, 28.0, sclera_col, soft=1.4)
            # Warm amber/hazel iris
            irx, iry = 22.0 * iris_scale, 24.0 * iris_scale
            draw_ellipse(ox, oy, cx, cy + 1.5, irx, iry, iris_dark, soft=1.4)
            draw_ellipse(ox, oy, cx, cy + 4.0, irx * 0.85, iry * 0.82, iris_mid, soft=1.6)
            draw_ellipse(ox, oy, cx, cy + 9.5, irx * 0.64, iry * 0.46, iris_glow, soft=2.2)
            # Pupil
            draw_ellipse(ox, oy, cx, cy - 0.5, irx * 0.44, iry * 0.46, pupil_col, soft=1.2)
            # Specular highlights
            draw_ellipse(ox, oy, cx - 7.5, cy - 8.0, 6.8, 6.8, (1.0, 1.0, 1.0, 1.0), soft=1.0)
            draw_ellipse(ox, oy, cx + 8.0, cy + 9.0, 3.2, 3.2, (1.0, 0.95, 0.80, 0.95), soft=0.9)
            # Soft upper lash arc + thin lower lid accent
            draw_arc(ox, oy, cx - 31, cy + 1, cx, cy - 32, cx + 31, cy + 1, 5.0, lash_col)
            draw_arc(ox, oy, cx - 18, cy + 26, cx, cy + 30, cx + 18, cy + 26, 1.6, (0.30, 0.16, 0.10, 0.65))

    cells = {}
    for name, col, row in layout:
        ox, oy = col * cell_w, row * cell_h
        if name == "eye-neutral":
            draw_open_eye_pair(ox, oy, iris_scale=1.0, worried=False)
        elif name == "eye-surprised":
            draw_open_eye_pair(ox, oy, iris_scale=0.82, worried=False)
        elif name == "eye-worried":
            draw_open_eye_pair(ox, oy, iris_scale=0.88, worried=True)
        elif name == "eye-blink":
            for sign in (-1, 1):
                cx = 128.0 + sign * 52.0
                draw_arc(ox, oy, cx - 20, 44, cx, 39, cx + 20, 45, 2.6, brow_col)
                draw_arc(ox, oy, cx - 24, 70, cx, 84, cx + 24, 70, 4.0, lash_col)
        elif name == "eye-happy":
            for sign in (-1, 1):
                cx = 128.0 + sign * 52.0
                draw_arc(ox, oy, cx - 20, 42, cx, 36, cx + 20, 43, 2.6, brow_col)
                draw_arc(ox, oy, cx - 24, 78, cx, 56, cx + 24, 78, 4.2, lash_col)
        elif name == "mouth-smile":
            draw_arc(ox, oy, 102, 58, 128, 72, 154, 58, 2.8, mouth_line)
        elif name == "mouth-open":
            draw_ellipse(ox, oy, 128, 66, 22, 15, mouth_line, soft=1.4)
            draw_ellipse(ox, oy, 128, 67, 18, 12, (0.88, 0.44, 0.38, 1.0), soft=1.2)
            # Trim top half flat for cheerful smile shape
            for py in range(44, 62):
                for px in range(100, 156):
                    y = atlas_h - 1 - (oy + py)
                    idx = (y * atlas_w + (ox + px)) * 4
                    buf[idx : idx + 4] = [0.0, 0.0, 0.0, 0.0]
            draw_arc(ox, oy, 106, 62, 128, 65, 150, 62, 2.4, mouth_line)
        elif name == "mouth-o":
            draw_ellipse(ox, oy, 128, 64, 12, 15, mouth_line, soft=1.4)
            draw_ellipse(ox, oy, 128, 64, 8.5, 11.5, (0.86, 0.42, 0.36, 1.0), soft=1.2)
        elif name == "mouth-worried":
            draw_arc(ox, oy, 102, 68, 115, 58, 128, 66, 2.6, mouth_line)
            draw_arc(ox, oy, 128, 66, 141, 74, 154, 64, 2.6, mouth_line)

        u = ox / atlas_w
        w = cell_w / atlas_w
        h = cell_h / atlas_h
        cells[name] = {
            "x": ox,
            "y": oy,
            "width": cell_w,
            "height": cell_h,
            "uv": {"u": u, "v": 1.0 - (oy + cell_h) / atlas_h, "w": w, "h": h},
            "uvGltf": {"u": u, "v": oy / atlas_h, "w": w, "h": h},
        }

    im = bpy.data.images.new("AZhuFaceAtlas", width=atlas_w, height=atlas_h, alpha=True)
    im.pixels.foreach_set(buf)
    im.filepath_raw = os.path.abspath(ATLAS_PNG)
    im.file_format = "PNG"
    im.save()
    bpy.data.images.remove(im)

    manifest = {
        "image": "a-zhu-face-atlas.png",
        "width": atlas_w,
        "height": atlas_h,
        "cellWidth": cell_w,
        "cellHeight": cell_h,
        "defaultEyes": "eye-neutral",
        "defaultMouth": "mouth-smile",
        "notes": "Use `uv` with THREE.TextureLoader (flipY=true) or `uvGltf` with GLTFLoader textures (flipY=false).",
        "cells": cells,
    }
    with open(ATLAS_JSON, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")

    os.makedirs(os.path.dirname(ATLAS_PROVENANCE), exist_ok=True)
    provenance = {
        "prompt": "Procedurally generated 1024x512 RGBA chibi face atlas for A-zhu (warm amber-brown eyes: eye-neutral, eye-blink, eye-happy, eye-surprised, eye-worried; mouths: mouth-smile, mouth-open, mouth-o, mouth-worried) matching /home/kevin/coding/express-art-inbox/a-zhu/turnaround.png.",
        "model": "procedural-blender-image-api (scripts/art/build_a_zhu.py)",
        "date": "2026-11-26",
        "purpose": "Shipped RGBA face decal atlas for public/world/models/a-zhu.glb",
    }
    with open(ATLAS_PROVENANCE, "w", encoding="utf-8") as f:
        json.dump(provenance, f, indent=2)
        f.write("\n")


def build_materials() -> dict[str, bpy.types.Material]:
    return {
        "skin": make_material("az_skin", "#f6dac4", roughness=0.78),
        "blush": make_material("az_blush", "#ef978f", roughness=0.86),
        "hair": make_material("az_hair_chestnut", "#7c4a2e", roughness=0.74),
        "jade": make_material("az_hairpin_jade", "#83c49d", roughness=0.62),
        "cream": make_material("az_tunic_cream", "#f2ebd2", roughness=0.82),
        "cream_soft": make_material("az_skirt_cream", "#ebe6d2", roughness=0.84),
        "bamboo": make_material("az_bamboo_green", "#95b870", roughness=0.80),
        "sage": make_material("az_sage_trim", "#6e9255", roughness=0.78),
        "white": make_material("az_under_collar", "#faf8f2", roughness=0.84),
        "shoe": make_material("az_shoe_brown", "#524034", roughness=0.76),
        "sole": make_material("az_shoe_sole", "#ddd4be", roughness=0.84),
        "flute": make_material("az_flute_bamboo", "#dfc172", roughness=0.64),
        "flute_ring": make_material("az_flute_node", "#a6853c", roughness=0.68),
        "red": make_material("az_tassel_red", "#c8423b", roughness=0.66),
        "face_eyes": make_decal_material(
            "face_eyes_mat", ATLAS_PNG, uv_offset=(0.0, 0.75), uv_scale=(0.25, 0.25), roughness=0.62
        ),
        "face_mouth": make_decal_material(
            "face_mouth_mat", ATLAS_PNG, uv_offset=(0.0, 0.25), uv_scale=(0.25, 0.25), roughness=0.62
        ),
    }


def build_body_parts(mats: dict[str, bpy.types.Material]) -> dict[str, list[bpy.types.Object]]:
    groups: dict[str, list[bpy.types.Object]] = {
        "torso": [],
        "skirt": [],
        "arm_l": [],
        "arm_r": [],
        "leg_l": [],
        "leg_r": [],
        "head": [],
        "hand_r": [],
    }

    # --- 1. Cloth Shoes & Wide Flowing Hanfu Trousers/Legs (Z = 0.00 to 0.27) ---
    for side, sx in (("l", 1.0), ("r", -1.0)):
        x = sx * 0.068
        shoe = make_ellipsoid(
            f"shoe_{side}",
            radii=(0.043, 0.062, 0.028),
            location=(x, -0.014, 0.026),
            segments=16,
            rings=10,
            mat=mats["shoe"],
        )
        for v in shoe.data.vertices:
            if v.co.z < 0.005:
                v.co.z = 0.0
        shoe.data.update()
        sole = make_lathe(
            f"sole_{side}",
            [(0.043, 0.0), (0.045, 0.011), (0.042, 0.014)],
            segments=16,
            center=(x, -0.014, 0.0),
            scale_xy=(1.0, 1.38),
            mat=mats["sole"],
        )
        # Wide flowing cream hanfu trouser leg descending nearly to ankle
        trouser = make_lathe(
            f"trouser_{side}",
            [(0.056, 0.048), (0.064, 0.130), (0.066, 0.240), (0.060, 0.300)],
            segments=14,
            center=(x, 0.0, 0.0),
            mat=mats["cream_soft"],
        )
        groups[f"leg_{side}"].extend([shoe, sole, trouser])

    # --- 2. Layered Long Cream Robe Skirt + Bamboo-Green Peplum + Tied Sage Waist Sash ---
    lower_robe = make_lathe(
        "lower_robe",
        [(0.172, 0.088), (0.160, 0.165), (0.145, 0.255), (0.130, 0.355), (0.115, 0.435)],
        segments=28,
        scale_xy=(1.04, 0.90),
        mat=mats["cream_soft"],
    )
    robe_hem = make_lathe(
        "robe_hem_sage",
        [(0.177, 0.085), (0.177, 0.102), (0.173, 0.112)],
        segments=28,
        scale_xy=(1.045, 0.905),
        mat=mats["sage"],
        cap_bottom=False,
        cap_top=False,
    )
    # Bamboo-green overskirt peplum flaring from waist (Z = 0.255 .. 0.440)
    peplum = make_lathe(
        "peplum",
        [(0.168, 0.258), (0.152, 0.315), (0.136, 0.380), (0.120, 0.440)],
        segments=24,
        scale_xy=(1.05, 0.90),
        mat=mats["bamboo"],
    )
    # Sage-green waist sash belt
    sash = make_lathe(
        "waist_sash",
        [(0.128, 0.415), (0.132, 0.442), (0.130, 0.474), (0.122, 0.484)],
        segments=24,
        scale_xy=(1.06, 0.88),
        mat=mats["sage"],
    )
    # Sash knot & two flowing front ribbon ends
    knot = make_ellipsoid("sash_knot", (0.032, 0.022, 0.024), (0.036, -0.118, 0.448), segments=10, rings=8, mat=mats["sage"])
    rib1 = make_swept_clump(
        "sash_tail_1",
        catmull_rom_samples([
            (0.032, -0.120, 0.442, 0.018, 0.008),
            (0.044, -0.140, 0.355, 0.022, 0.007),
            (0.052, -0.156, 0.245, 0.016, 0.006),
        ], 3),
        ring_segments=8,
        mat=mats["sage"],
    )
    rib2 = make_swept_clump(
        "sash_tail_2",
        catmull_rom_samples([
            (0.042, -0.122, 0.442, 0.016, 0.007),
            (0.068, -0.142, 0.365, 0.020, 0.006),
            (0.082, -0.154, 0.275, 0.014, 0.005),
        ], 3),
        ring_segments=8,
        mat=mats["sage"],
    )
    groups["skirt"].extend([lower_robe, robe_hem, peplum, sash, knot, rib1, rib2])

    # --- 3. Cream Hanfu Upper Tunic + Cross-Collar Sage Trim + Neck ---
    tunic = make_lathe(
        "tunic",
        [(0.125, 0.445), (0.122, 0.495), (0.114, 0.545), (0.094, 0.588), (0.056, 0.608)],
        segments=22,
        scale_xy=(1.05, 0.84),
        mat=mats["cream"],
    )
    under_collar = make_lathe(
        "under_collar",
        [(0.058, 0.585), (0.054, 0.618), (0.048, 0.626)],
        segments=18,
        scale_xy=(1.0, 0.92),
        mat=mats["white"],
    )
    # Traditional crossed hanfu lapels (Y-shaped sage border)
    lapel_l = make_swept_clump(
        "lapel_l",
        catmull_rom_samples([
            (0.046, -0.052, 0.612, 0.012, 0.006),
            (0.012, -0.096, 0.545, 0.013, 0.006),
            (-0.028, -0.108, 0.478, 0.012, 0.006),
        ], 3),
        ring_segments=8,
        mat=mats["sage"],
    )
    lapel_r = make_swept_clump(
        "lapel_r",
        catmull_rom_samples([
            (-0.046, -0.052, 0.612, 0.012, 0.006),
            (-0.016, -0.094, 0.556, 0.012, 0.006),
            (0.006, -0.100, 0.525, 0.011, 0.005),
        ], 3),
        ring_segments=8,
        mat=mats["sage"],
    )
    neck = make_lathe("neck", [(0.044, 0.585), (0.040, 0.640)], segments=14, mat=mats["skin"])
    groups["torso"].extend([tunic, under_collar, lapel_l, lapel_r, neck])

    # --- 4. Wide Flowing Hanfu Sleeves + Sage Cuffs + Hands ---
    for side, sx in (("l", 1.0), ("r", -1.0)):
        shoulder = make_ellipsoid(
            f"shoulder_{side}",
            radii=(0.046, 0.044, 0.044),
            location=(sx * 0.098, 0.0, 0.556),
            segments=12,
            rings=10,
            mat=mats["cream"],
        )
        sleeve = make_swept_clump(
            f"sleeve_{side}",
            catmull_rom_samples([
                (sx * 0.098, 0.0, 0.556, 0.046, 0.042),
                (sx * 0.160, -0.002, 0.506, 0.054, 0.044),
                (sx * 0.218, -0.004, 0.452, 0.064, 0.048),
            ], 3),
            ring_segments=12,
            mat=mats["cream"],
        )
        cuff = make_swept_clump(
            f"cuff_{side}",
            [
                (sx * 0.208, -0.004, 0.460, 0.066, 0.050),
                (sx * 0.238, -0.005, 0.432, 0.070, 0.052),
            ],
            ring_segments=12,
            mat=mats["sage"],
        )
        hand = make_ellipsoid(
            f"hand_{side}",
            radii=(0.035, 0.027, 0.029),
            location=(sx * 0.258, -0.008, 0.412),
            rotation=(0.0, sx * math.radians(42), 0.0),
            segments=12,
            rings=10,
            mat=mats["skin"],
        )
        thumb = make_ellipsoid(
            f"thumb_{side}",
            radii=(0.013, 0.011, 0.012),
            location=(sx * 0.246, -0.026, 0.424),
            segments=8,
            rings=6,
            mat=mats["skin"],
        )
        groups[f"arm_{side}"].extend([shoulder, sleeve, cuff, hand, thumb])

    # --- 5. Pale Bamboo Transverse Flute (Dizi) + Red Tassel in Right Hand (x = -0.26) ---
    flute_ctrl = [
        (-0.262,  0.150, 0.398, 0.014, 0.014),
        (-0.262,  0.000, 0.402, 0.014, 0.014),
        (-0.262, -0.205, 0.408, 0.014, 0.014),
    ]
    flute_tube = make_swept_clump("flute_tube", flute_ctrl, ring_segments=10, mat=mats["flute"])
    groups["hand_r"].append(flute_tube)
    for n_idx, fy in enumerate((-0.14, -0.05, 0.04, 0.11)):
        node_ring = make_ellipsoid(
            f"flute_node_{n_idx}",
            radii=(0.016, 0.006, 0.016),
            location=(-0.262, fy, 0.403),
            segments=10,
            rings=6,
            mat=mats["flute_ring"],
        )
        groups["hand_r"].append(node_ring)
    # Cinnabar-red flute cord & tassel hanging from back end of flute
    flute_cord = make_swept_clump(
        "flute_tassel_cord",
        [(-0.262, 0.118, 0.396, 0.004, 0.004), (-0.262, 0.120, 0.345, 0.004, 0.004)],
        ring_segments=6,
        mat=mats["red"],
    )
    flute_tassel = make_lathe(
        "flute_tassel",
        [(0.016, 0.265), (0.012, 0.315), (0.007, 0.348)],
        segments=10,
        center=(-0.262, 0.120, 0.0),
        mat=mats["red"],
    )
    groups["hand_r"].extend([flute_cord, flute_tassel])

    # --- 6. Chibi Head + Flush Curved Blush + Side Ears ---
    head = make_ellipsoid("head_base", radii=HEAD_RADII, location=HEAD_CENTER, segments=24, rings=16, mat=mats["skin"])
    for v in head.data.vertices:
        dz = v.co.z - HEAD_CENTER[2]
        if dz < 0.0 and v.co.y < 0.02:
            cheek = math.exp(-((dz + 0.055) / 0.075) ** 2) * (1.0 - math.exp(-(v.co.x / 0.05) ** 2))
            v.co.x *= 1.0 + 0.048 * cheek
            v.co.y -= 0.005 * cheek
    head.data.update()
    groups["head"].append(head)

    for side, sx in (("l", 1.0), ("r", -1.0)):
        bm_b = bmesh.new()
        cx, cy, cz = HEAD_CENTER
        # Account for subtle cheek puff so blush rests cleanly flush on surface
        rx, ry, rz = HEAD_RADII[0] + 0.009, HEAD_RADII[1] + 0.009, HEAD_RADII[2] + 0.006
        az_c, el_c = sx * math.radians(31.0), math.radians(-22.0)
        center_v = bm_b.verts.new((cx + rx * math.cos(el_c) * math.sin(az_c), cy - ry * math.cos(el_c) * math.cos(az_c), cz + rz * math.sin(el_c)))
        ring_v = []
        for k in range(12):
            ang = 2.0 * math.pi * k / 12
            az, el = az_c + math.radians(9.0) * math.cos(ang), el_c + math.radians(5.0) * math.sin(ang)
            ring_v.append(bm_b.verts.new((cx + rx * math.cos(el) * math.sin(az), cy - ry * math.cos(el) * math.cos(az), cz + rz * math.sin(el))))
        for k in range(12):
            bm_b.faces.new((center_v, ring_v[k], ring_v[(k + 1) % 12]))
        blush_obj = make_bmesh_object(f"blush_{side}", bm_b, mat=mats["blush"], smooth=True)
        bm_fix = bmesh.new()
        bm_fix.from_mesh(blush_obj.data)
        for f in bm_fix.faces:
            if f.normal.y > 0:
                f.normal_flip()
        bm_fix.to_mesh(blush_obj.data)
        bm_fix.free()
        blush_obj.data.update()
        groups["head"].append(blush_obj)

        # Cute visible side ears (A-zhu's hair sweeps cleanly behind her ears!)
        ear_h = make_ellipsoid(
            f"side_ear_{side}",
            radii=(0.026, 0.023, 0.033),
            location=(sx * 0.202, -0.012, 0.766),
            segments=10,
            rings=8,
            mat=mats["skin"],
        )
        groups["head"].append(ear_h)

    # --- 7. Warm Chestnut Half-Up Hair + Sleek Chin-Length Bob + Top Bun + Jade Hairpin ---
    crown_cap = make_ellipsoid("hair_crown_cap", radii=(0.208, 0.198, 0.202), location=(0.0, 0.006, 0.802), segments=22, rings=14, mat=mats["hair"])
    bm_cap = bmesh.new()
    bm_cap.from_mesh(crown_cap.data)
    # Leave a clean arched forehead opening only in front below the hairline (no temple gaps!)
    to_del = [v for v in bm_cap.verts if v.co.y < -0.082 and v.co.z < 0.870 and abs(v.co.x) < 0.148]
    bmesh.ops.delete(bm_cap, geom=to_del, context="VERTS")
    bm_cap.to_mesh(crown_cap.data)
    bm_cap.free()
    crown_cap.data.update()
    groups["head"].append(crown_cap)

    # Smooth sculpted back bob shell hugging the head and curling softly inward at chin level
    bob_shell = make_lathe(
        "hair_back_bob",
        [
            (0.155, 0.625),
            (0.198, 0.655),
            (0.214, 0.725),
            (0.212, 0.815),
            (0.198, 0.900),
            (0.145, 0.968),
            (0.055, 0.996),
        ],
        segments=28,
        center=(0.0, 0.032, 0.0),
        scale_xy=(1.02, 0.94),
        mat=mats["hair"],
        cap_bottom=True,
        cap_top=True,
    )
    # Carve open the face opening on the front (-Y) of the bob shell so ears & cheeks read cleanly
    bm_bob = bmesh.new()
    bm_bob.from_mesh(bob_shell.data)
    front_cut = [v for v in bm_bob.verts if v.co.y < -0.025 and v.co.z < 0.875]
    bmesh.ops.delete(bm_bob, geom=front_cut, context="VERTS")
    # Gently taper bottom back inward and add subtle organic hair volume wave
    for v in bm_bob.verts:
        ang = math.atan2(v.co.x, v.co.y - 0.032)
        wave = 0.004 * math.cos(6.0 * ang)
        if v.co.z < 0.86:
            r = math.hypot(v.co.x, v.co.y - 0.032)
            if r > 0.02:
                scale = (r + wave) / r
                v.co.x *= scale
                v.co.y = 0.032 + (v.co.y - 0.032) * scale
    bm_bob.to_mesh(bob_shell.data)
    bm_bob.free()
    bob_shell.data.update()
    groups["head"].append(bob_shell)

    # Graceful center-parted front sweeping curtains curving smoothly above/behind the ears to the bun
    for side, sx in (("l", 1.0), ("r", -1.0)):
        front_sweep = catmull_rom_samples([
            (sx * 0.006, -0.088, 0.978, 0.032, 0.022),
            (sx * 0.095, -0.144, 0.916, 0.044, 0.024),
            (sx * 0.172, -0.082, 0.858, 0.042, 0.024),
            (sx * 0.194,  0.022, 0.822, 0.036, 0.022),
            (sx * 0.132,  0.140, 0.875, 0.034, 0.022),
            (sx * 0.032,  0.115, 0.978, 0.024, 0.018),
        ], 3)
        groups["head"].append(make_swept_clump(f"hair_sweep_{side}", front_sweep, ring_segments=8, mat=mats["hair"]))

        # Delicate side bob lock tucking gently behind ear and curling inward toward jaw
        side_lock = catmull_rom_samples([
            (sx * 0.156,  0.015, 0.875, 0.034, 0.026),
            (sx * 0.184,  0.005, 0.760, 0.038, 0.028),
            (sx * 0.170, -0.012, 0.668, 0.034, 0.025),
            (sx * 0.128, -0.020, 0.628, 0.018, 0.015),
        ], 3)
        groups["head"].append(make_swept_clump(f"hair_side_{side}", side_lock, ring_segments=8, mat=mats["hair"]))

    # Neat high back-crown top-knot bun + pale jade cloud hairpin
    bun = make_ellipsoid("hair_bun", radii=(0.092, 0.088, 0.076), location=(0.0, 0.075, 1.028), segments=18, rings=12, mat=mats["hair"])
    bun_wrap = make_lathe(
        "hair_bun_wrap",
        [(0.074, 0.976), (0.084, 0.996), (0.078, 1.010)],
        segments=16,
        center=(0.0, 0.075, 0.0),
        mat=mats["hair"],
    )
    pin_shaft = make_swept_clump(
        "hairpin_shaft",
        [(-0.150, 0.075, 1.022, 0.006, 0.006), (0.152, 0.075, 1.028, 0.008, 0.008)],
        ring_segments=8,
        mat=mats["jade"],
    )
    pin_cloud1 = make_ellipsoid("hairpin_cloud1", (0.028, 0.018, 0.020), (0.152, 0.075, 1.030), segments=10, rings=8, mat=mats["jade"])
    pin_cloud2 = make_ellipsoid("hairpin_cloud2", (0.020, 0.015, 0.016), (0.130, 0.075, 1.042), segments=10, rings=8, mat=mats["jade"])
    groups["head"].extend([bun, bun_wrap, pin_shaft, pin_cloud1, pin_cloud2])

    return groups


def build_face_decals(mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, bpy.types.Object]:
    face_eyes = make_curved_face_decal(
        "face_eyes",
        head_center=HEAD_CENTER,
        head_radii=HEAD_RADII,
        width_angle=math.radians(100.0),
        height_angle=math.radians(52.0),
        center_elev_angle=math.radians(-4.0),
        offset_out=0.0075,
        seg_x=14,
        seg_y=6,
        mat=mats["face_eyes"],
    )
    face_mouth = make_curved_face_decal(
        "face_mouth",
        head_center=HEAD_CENTER,
        head_radii=HEAD_RADII,
        width_angle=math.radians(50.0),
        height_angle=math.radians(24.0),
        center_elev_angle=math.radians(-29.0),
        offset_out=0.0055,
        seg_x=10,
        seg_y=5,
        mat=mats["face_mouth"],
    )
    return face_eyes, face_mouth


def build_armature() -> bpy.types.Object:
    arm_data = bpy.data.armatures.new("AZhuRig")
    arm_obj = bpy.data.objects.new("AZhuRig", arm_data)
    link_obj(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent_name=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent_name:
            b.parent = eb[parent_name]
            b.use_connect = connect
        return b

    add_bone("root", (0.0, 0.0, 0.0), (0.0, -0.12, 0.0))
    add_bone("hips", (0.0, 0.0, 0.34), (0.0, 0.0, 0.43), "root")
    add_bone("spine", (0.0, 0.0, 0.43), (0.0, 0.0, 0.51), "hips", True)
    add_bone("chest", (0.0, 0.0, 0.51), (0.0, 0.0, 0.59), "spine", True)
    add_bone("neck", (0.0, 0.0, 0.59), (0.0, 0.0, 0.64), "chest", True)
    add_bone("head", (0.0, 0.0, 0.64), (0.0, 0.0, 0.96), "neck", True)

    for side, sx in (("l", 1.0), ("r", -1.0)):
        add_bone(f"upper_arm_{side}", (sx * 0.098, 0.0, 0.556), (sx * 0.168, -0.002, 0.496), "chest")
        add_bone(f"lower_arm_{side}", (sx * 0.168, -0.002, 0.496), (sx * 0.238, -0.005, 0.432), f"upper_arm_{side}", True)
        add_bone(f"hand_{side}", (sx * 0.238, -0.005, 0.432), (sx * 0.280, -0.010, 0.394), f"lower_arm_{side}", True)

    for side, sx in (("l", 1.0), ("r", -1.0)):
        x = sx * 0.068
        add_bone(f"upper_leg_{side}", (x, 0.0, 0.275), (x, 0.0, 0.160), "hips")
        add_bone(f"lower_leg_{side}", (x, 0.0, 0.160), (x, 0.0, 0.048), f"upper_leg_{side}", True)
        add_bone(f"foot_{side}", (x, 0.0, 0.048), (x, -0.065, 0.015), f"lower_leg_{side}", True)

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def _smoothstep(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def weight_rigid(obj: bpy.types.Object, arm_obj: bpy.types.Object, bone_name: str) -> None:
    obj.parent = arm_obj
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add([v.index for v in obj.data.vertices], 1.0, "REPLACE")


def weight_chain(obj, arm_obj, bone_names, axis_fn, splits, blend=0.025) -> None:
    obj.parent = arm_obj
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    vgs = [obj.vertex_groups.new(name=b) for b in bone_names]
    s0, s1 = splits
    for v in obj.data.vertices:
        t = axis_fn(v.co)
        w1_in = _smoothstep(s0 - blend, s0 + blend, t)
        w2_in = _smoothstep(s1 - blend, s1 + blend, t)
        weights = [1.0 - w1_in, w1_in * (1.0 - w2_in), w2_in]
        tot = sum(weights) or 1.0
        for vg, w in zip(vgs, weights):
            if w > 1e-4:
                vg.add([v.index], w / tot, "REPLACE")


def bind_meshes(arm_obj, groups, face_eyes, face_mouth) -> list[bpy.types.Object]:
    torso = join_objects(groups["torso"], "a_zhu_torso")
    skirt = join_objects(groups["skirt"], "a_zhu_skirt")
    arm_l = join_objects(groups["arm_l"], "a_zhu_arm_l")
    arm_r = join_objects(groups["arm_r"], "a_zhu_arm_r")
    leg_l = join_objects(groups["leg_l"], "a_zhu_leg_l")
    leg_r = join_objects(groups["leg_r"], "a_zhu_leg_r")
    head = join_objects(groups["head"], "a_zhu_head")
    flute = join_objects(groups["hand_r"], "a_zhu_flute")

    weight_chain(torso, arm_obj, ["hips", "spine", "chest"], lambda p: p.z, [0.45, 0.52], 0.035)
    weight_rigid(skirt, arm_obj, "hips")
    weight_chain(arm_l, arm_obj, ["upper_arm_l", "lower_arm_l", "hand_l"], lambda p: p.x, [0.168, 0.236], 0.020)
    weight_chain(arm_r, arm_obj, ["upper_arm_r", "lower_arm_r", "hand_r"], lambda p: -p.x, [0.168, 0.236], 0.020)
    weight_chain(leg_l, arm_obj, ["upper_leg_l", "lower_leg_l", "foot_l"], lambda p: -p.z, [-0.160, -0.048], 0.022)
    weight_chain(leg_r, arm_obj, ["upper_leg_r", "lower_leg_r", "foot_r"], lambda p: -p.z, [-0.160, -0.048], 0.022)
    weight_rigid(head, arm_obj, "head")
    weight_rigid(face_eyes, arm_obj, "head")
    weight_rigid(face_mouth, arm_obj, "head")
    weight_rigid(flute, arm_obj, "hand_r")

    return [torso, skirt, arm_l, arm_r, leg_l, leg_r, head, face_eyes, face_mouth, flute]


def _reset_pose(arm_obj) -> None:
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_quaternion = Quaternion((1.0, 0.0, 0.0, 0.0))
        pb.scale = (1.0, 1.0, 1.0)


def _key_world(arm_obj, bone_name, frame, world_euler_deg=None, world_loc=None) -> None:
    pb = arm_obj.pose.bones[bone_name]
    pb.rotation_mode = "QUATERNION"
    rest_mat = arm_obj.data.bones[bone_name].matrix_local.to_3x3()
    if world_euler_deg is not None:
        q_w = Euler(tuple(math.radians(a) for a in world_euler_deg), "XYZ").to_quaternion()
        pb.rotation_quaternion = (rest_mat.inverted() @ q_w.to_matrix() @ rest_mat).to_quaternion()
        pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
    if world_loc is not None:
        pb.location = rest_mat.inverted() @ Vector(world_loc)
        pb.keyframe_insert(data_path="location", frame=frame)


def create_clip(arm_obj, name: str, end_frame: int, builder) -> None:
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()
    act = bpy.data.actions.new(name=name)
    arm_obj.animation_data.action = act
    if hasattr(act, "slots"):
        slot = act.slots.new(id_type="OBJECT", name=arm_obj.name)
        arm_obj.animation_data.action_slot = slot

    _reset_pose(arm_obj)
    for pb in arm_obj.pose.bones:
        pb.keyframe_insert(data_path="rotation_quaternion", frame=0)
        if pb.name in ("root", "hips"):
            pb.keyframe_insert(data_path="location", frame=0)

    builder(arm_obj)

    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 0, act)
    strip.action_frame_start = 0
    strip.action_frame_end = end_frame
    arm_obj.animation_data.action = None
    _reset_pose(arm_obj)


def build_animations(arm_obj) -> None:
    bpy.context.scene.render.fps = FPS
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")

    def anim_idle(arm):
        for f, z_bob, chest_x, head_y, arm_lift in [
            (0,  0.000,  0.0,  0.0, 0.0),
            (15, 0.010, -2.0,  2.5, 3.5),
            (30, 0.000,  0.0,  0.0, 0.0),
            (45, 0.009, -1.8, -2.5, 3.0),
            (60, 0.000,  0.0,  0.0, 0.0),
        ]:
            _key_world(arm, "hips", f, world_loc=(0.0, 0.0, z_bob))
            _key_world(arm, "chest", f, world_euler_deg=(chest_x, 0.0, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(-chest_x * 0.5, head_y, 0.0))
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, -arm_lift, 0.0))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0,  arm_lift, 0.0))

    def anim_wave(arm):
        for f, body_roll, arm_up, arm_fwd, forearm_w, head_roll in [
            (0,   0.0,  0.0,  0.0,   0.0,  0.0),
            (8,  -4.0, 62.0, 24.0, -16.0, -5.0),
            (15, -5.0, 66.0, 26.0,  20.0, -6.0),
            (22, -4.0, 62.0, 24.0, -18.0, -5.0),
            (29, -5.0, 66.0, 26.0,  18.0, -6.0),
            (35, -2.5, 38.0, 14.0,  -5.0, -3.0),
            (42,  0.0,  0.0,  0.0,   0.0,  0.0),
        ]:
            _key_world(arm, "spine", f, world_euler_deg=(0.0, body_roll, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(0.0, head_roll, 0.0))
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, -arm_up, -arm_fwd))
            _key_world(arm, "lower_arm_l", f, world_euler_deg=(0.0, forearm_w, 0.0))

    def anim_cheer(arm):
        for f, z_up, arm_up, arm_fwd, elbow_up, head_roll in [
            (0,   0.00,  0.0,  0.0,  0.0,  0.0),
            (6,  -0.015, 24.0, 10.0, 5.0, -3.0),
            (13,  0.075, 64.0, 24.0, 12.0, 6.0),
            (20,  0.00,  48.0, 18.0, 7.0, -5.0),
            (27,  0.068, 66.0, 26.0, 14.0, 6.0),
            (36,  0.00,  0.0,  0.0,  0.0,  0.0),
        ]:
            _key_world(arm, "hips", f, world_loc=(0.0, 0.0, z_up))
            _key_world(arm, "chest", f, world_euler_deg=(-4.0 if z_up > 0 else 1.5, 0.0, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(-4.0 if z_up > 0 else 0.0, head_roll, 0.0))
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, -arm_up, -arm_fwd))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0,  arm_up,  arm_fwd))
            _key_world(arm, "lower_arm_l", f, world_euler_deg=(0.0, -elbow_up, 0.0))
            _key_world(arm, "lower_arm_r", f, world_euler_deg=(0.0,  elbow_up, 0.0))

    def anim_worried(arm):
        for f, z_dip, spine_x, head_x, head_y, arm_fwd in [
            (0,   0.000, 0.0,  0.0,  0.0,  0.0),
            (7,  -0.020, 7.0, 14.0, -4.0, 12.0),
            (16, -0.016, 5.0, 18.0,  4.0, 10.0),
            (26, -0.014, 4.0, 14.0, -3.0,  8.0),
            (36,  0.000, 0.0,  0.0,  0.0,  0.0),
        ]:
            _key_world(arm, "hips", f, world_loc=(0.0, 0.0, z_dip))
            _key_world(arm, "spine", f, world_euler_deg=(spine_x, 0.0, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(head_x, head_y, 0.0))
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, 10.0, -arm_fwd))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0, -10.0, arm_fwd))

    create_clip(arm_obj, "idle", 60, anim_idle)
    create_clip(arm_obj, "wave", 42, anim_wave)
    create_clip(arm_obj, "cheer", 36, anim_cheer)
    create_clip(arm_obj, "worried", 36, anim_worried)
    bpy.ops.object.mode_set(mode="OBJECT")


def main() -> None:
    clear_scene()
    generate_a_zhu_face_atlas()
    mats = build_materials()
    groups = build_body_parts(mats)
    face_eyes, face_mouth = build_face_decals(mats)
    arm_obj = build_armature()
    meshes = bind_meshes(arm_obj, groups, face_eyes, face_mouth)
    build_animations(arm_obj)

    tris = count_triangles(meshes)
    print(f"A-zhu triangle count: {tris} (budget <= 12000)")
    assert tris <= 12000, f"Exceeded 12k triangle budget: {tris}"

    paths = render_turntable_previews(
        out_dir=PREVIEW_DIR,
        target_center=(0.0, 0.0, 0.56),
        distance=2.15,
        bg_hex="#d0d2d6",
        resolution=640,
        extra_views=[("back", 180.0, 8.0)],
    )
    make_contact_sheet(paths, os.path.join(PREVIEW_DIR, "contact.png"), cols=2)

    export_glb(OUT_GLB, export_animations=True)
    summary = inspect_glb(OUT_GLB)
    assert summary["triangles"] <= 12000, f"GLB tris exceeded 12k: {summary['triangles']}"
    clip_names = {a["name"] for a in summary["animations"]}
    expected_clips = {"idle", "wave", "cheer", "worried"}
    assert expected_clips.issubset(clip_names), f"Missing clips: {expected_clips - clip_names}"
    print("A-zhu export verified successfully!")


if __name__ == "__main__":
    main()
