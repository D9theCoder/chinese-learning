"""Build the Lantern Haven modular low-poly diorama kit (lantern-haven-kit.glb).

16 core diorama nodes plus modular living-street nodes, every piece in metres
with origin at base centre (0, 0, 0) (or top hook / wall mount for hanging
street props):
    Core diorama:
      stage_pad, stage_pad_boss, house_a, house_b, pavilion, bridge_arch,
      willow, pine, lantern_post, lantern_string, rock_a, rock_b, bush,
      stairs, dock, ground_tile
    Living street (split static frames + animated props):
      lantern_hanging, lantern_post_frame, lantern_string_posts,
      lantern_string_rope, street_banner, house_a_frame, house_b_frame,
      willow_trunk, willow_canopy, pine_trunk, pine_canopy

Key emissive-target material:
    lantern_paper (on every lantern body and warm glowing house window)

Budget: < 35,000 triangles total.

Run:
    ~/opt/blender-5.2.5-linux-x64/blender -b --python scripts/art/build_lantern_haven_kit.py
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    catmull_rom_samples,
    clear_scene,
    count_triangles,
    export_glb,
    inspect_glb,
    join_objects,
    make_bmesh_object,
    make_contact_sheet,
    make_ellipsoid,
    make_lathe,
    make_material,
    make_swept_clump,
    render_turntable_previews,
)

OUT_GLB = "public/world/models/lantern-haven-kit.glb"
PREVIEW_DIR = "/home/kevin/coding/express-art-inbox/models/lantern-haven-kit"


def make_box(
    name: str,
    size: tuple[float, float, float],
    center: tuple[float, float, float],
    rot_deg: tuple[float, float, float] = (0.0, 0.0, 0.0),
    bevel: float = 0.0,
    mat: bpy.types.Material | None = None,
    smooth: bool = False,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect="EDGES")
    if any(abs(a) > 1e-4 for a in rot_deg):
        rm = Euler(tuple(math.radians(a) for a in rot_deg), "XYZ").to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=rm, verts=bm.verts)
    bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return make_bmesh_object(name, bm, mat=mat, smooth=smooth)


def make_cylinder(
    name: str,
    radius_bottom: float,
    radius_top: float,
    height: float,
    base_center: tuple[float, float, float],
    segments: int = 10,
    mat: bpy.types.Material | None = None,
    smooth: bool = False,
) -> bpy.types.Object:
    return make_lathe(
        name,
        [(radius_bottom, 0.0), (radius_top, height)],
        segments=segments,
        center=base_center,
        mat=mat,
        smooth=smooth,
    )


def make_mini_lantern(
    prefix: str,
    center: tuple[float, float, float],
    scale: float,
    mats: dict[str, bpy.types.Material],
) -> list[bpy.types.Object]:
    cx, cy, cz = center
    body = make_ellipsoid(
        f"{prefix}_paper",
        radii=(0.11 * scale, 0.11 * scale, 0.13 * scale),
        location=(cx, cy, cz),
        segments=10,
        rings=7,
        mat=mats["lantern_paper"],
        smooth=True,
    )
    cap_t = make_cylinder(
        f"{prefix}_ct", 0.068 * scale, 0.058 * scale, 0.036 * scale,
        (cx, cy, cz + 0.11 * scale), segments=8, mat=mats["cinnabar"]
    )
    cap_b = make_cylinder(
        f"{prefix}_cb", 0.055 * scale, 0.065 * scale, 0.032 * scale,
        (cx, cy, cz - 0.14 * scale), segments=8, mat=mats["cinnabar"]
    )
    tassel = make_cylinder(
        f"{prefix}_ts", 0.022 * scale, 0.010 * scale, 0.075 * scale,
        (cx, cy, cz - 0.215 * scale), segments=6, mat=mats["gold"]
    )
    return [body, cap_t, cap_b, tassel]


def make_curved_gable_roof(
    prefix: str,
    width_x: float,
    depth_y: float,
    z_eave: float,
    ridge_h: float,
    mats: dict[str, bpy.types.Material],
) -> list[bpy.types.Object]:
    """Low-poly traditional upturned Chinese tiled gable roof."""
    parts = []
    bm = bmesh.new()
    # 5 cross-section points from -Y eave -> mid -> ridge -> mid -> +Y eave
    hy = depth_y * 0.5
    hx = width_x * 0.5
    profile = [
        (-hy,       z_eave + 0.08),
        (-hy * 0.6, z_eave + ridge_h * 0.30),
        (0.0,       z_eave + ridge_h),
        (hy * 0.6,  z_eave + ridge_h * 0.30),
        (hy,        z_eave + 0.08),
    ]
    thick = 0.09
    xs = [-hx, -hx * 0.55, 0.0, hx * 0.55, hx]
    top_grid = []
    bot_grid = []
    for x in xs:
        # Slight upward curve at outer eaves ends
        end_lift = 0.08 * ((abs(x) / max(1e-4, hx)) ** 2)
        t_row, b_row = [], []
        for y, z in profile:
            corner_lift = end_lift * (abs(y) / max(1e-4, hy))
            t_row.append(bm.verts.new((x, y, z + corner_lift)))
            b_row.append(bm.verts.new((x, y, z + corner_lift - thick)))
        top_grid.append(t_row)
        bot_grid.append(b_row)

    nx, ny = len(xs), len(profile)
    for ix in range(nx - 1):
        for iy in range(ny - 1):
            bm.faces.new((top_grid[ix][iy], top_grid[ix + 1][iy], top_grid[ix + 1][iy + 1], top_grid[ix][iy + 1]))
            bm.faces.new((bot_grid[ix][iy], bot_grid[ix][iy + 1], bot_grid[ix + 1][iy + 1], bot_grid[ix + 1][iy]))
    # Side edges
    for ix in range(nx - 1):
        bm.faces.new((top_grid[ix][0], bot_grid[ix][0], bot_grid[ix + 1][0], top_grid[ix + 1][0]))
        bm.faces.new((top_grid[ix][-1], top_grid[ix + 1][-1], bot_grid[ix + 1][-1], bot_grid[ix][-1]))
    for iy in range(ny - 1):
        bm.faces.new((top_grid[0][iy], top_grid[0][iy + 1], bot_grid[0][iy + 1], bot_grid[0][iy]))
        bm.faces.new((top_grid[-1][iy], bot_grid[-1][iy], bot_grid[-1][iy + 1], top_grid[-1][iy + 1]))

    parts.append(make_bmesh_object(f"{prefix}_tiles", bm, mat=mats["roof_slate"], smooth=False))
    # Ridge beam & decorative timber fascia
    parts.append(make_box(f"{prefix}_ridge", (width_x + 0.14, 0.14, 0.12), (0.0, 0.0, z_eave + ridge_h + 0.03), mat=mats["roof_trim"]))
    return parts


def build_stage_pad(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Round raised pad: radius 0.50 m, height 0.12 m, beveled rim."""
    base = make_lathe(
        "pad_base",
        [
            (0.50, 0.00),
            (0.50, 0.075),
            (0.47, 0.105),
            (0.44, 0.105),
        ],
        segments=28,
        mat=mats["stone_dark"],
        smooth=False,
    )
    rim = make_lathe(
        "pad_rim",
        [
            (0.495, 0.070),
            (0.500, 0.108),
            (0.472, 0.120),
            (0.415, 0.120),
            (0.405, 0.100),
        ],
        segments=28,
        mat=mats["gold"],
        smooth=True,
        cap_bottom=False,
        cap_top=False,
    )
    cap = make_lathe(
        "pad_cap",
        [(0.415, 0.092), (0.412, 0.108), (0.0, 0.108)],
        segments=28,
        mat=mats["stone_light"],
        smooth=False,
        cap_top=False,
    )
    return join_objects([base, rim, cap], "stage_pad")


def build_stage_pad_boss(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Grand round boss arena: radius 1.40 m, raised with front stone steps, railing & 4 lantern posts."""
    parts = []
    # Main circular raised stone terrace (height 0.42 m, radius 1.40 m)
    plinth = make_lathe(
        "arena_plinth",
        [
            (1.44, 0.00),
            (1.42, 0.36),
            (1.46, 0.39),
            (1.40, 0.42),
            (0.00, 0.42),
        ],
        segments=32,
        mat=mats["stone_mid"],
        smooth=False,
        cap_top=False,
    )
    inlay_outer = make_lathe(
        "arena_ring_gold",
        [(1.16, 0.421), (1.16, 0.432), (1.06, 0.432), (1.06, 0.421)],
        segments=32,
        mat=mats["gold"],
        smooth=False,
        cap_bottom=False,
        cap_top=False,
    )
    inlay_floor = make_lathe(
        "arena_floor",
        [(1.06, 0.422), (1.06, 0.428), (0.0, 0.428)],
        segments=32,
        mat=mats["stone_light"],
        smooth=False,
        cap_top=False,
    )
    parts.extend([plinth, inlay_outer, inlay_floor])

    # Curved perimeter balustrade posts & top rail (leaving a 70° front opening at -Y for stairs)
    n_posts = 12
    post_angles = []
    for i in range(n_posts):
        ang = math.radians(-55.0 + i * (290.0 / (n_posts - 1)))  # avoids -90° (-Y) entrance
        post_angles.append(ang)
        px = 1.32 * math.cos(ang)
        py = 1.32 * math.sin(ang)
        parts.append(make_box(f"bal_post_{i}", (0.11, 0.11, 0.34), (px, py, 0.59), mat=mats["stone_light"]))
        parts.append(make_box(f"bal_cap_{i}", (0.14, 0.14, 0.05), (px, py, 0.77), mat=mats["stone_mid"]))
    # Connecting rail segments between consecutive balustrade posts
    for i in range(n_posts - 1):
        a0, a1 = post_angles[i], post_angles[i + 1]
        p0 = Vector((1.32 * math.cos(a0), 1.32 * math.sin(a0), 0.72))
        p1 = Vector((1.32 * math.cos(a1), 1.32 * math.sin(a1), 0.72))
        mid = (p0 + p1) * 0.5
        length = (p1 - p0).length
        yaw = math.degrees(math.atan2(p1.y - p0.y, p1.x - p0.x))
        parts.append(make_box(f"bal_rail_{i}", (length, 0.07, 0.06), tuple(mid), rot_deg=(0.0, 0.0, yaw), mat=mats["stone_light"]))
        parts.append(make_box(f"bal_mid_{i}", (length, 0.05, 0.05), (mid.x, mid.y, 0.56), rot_deg=(0.0, 0.0, yaw), mat=mats["stone_mid"]))

    # 4 corner wooden lantern poles around the back/sides of the arena with glowing lanterns
    for p_idx, deg in enumerate((-35.0, 35.0, 145.0, 215.0)):
        ang = math.radians(deg)
        px = 1.24 * math.cos(ang)
        py = 1.24 * math.sin(ang)
        parts.append(make_cylinder(f"arena_pole_{p_idx}", 0.055, 0.045, 1.32, (px, py, 0.42), segments=8, mat=mats["wood"]))
        # Short inward arm + hanging lantern
        in_x = px * 0.85
        in_y = py * 0.85
        parts.append(make_swept_clump(
            f"arena_arm_{p_idx}",
            [(px, py, 1.66, 0.025, 0.025), (in_x, in_y, 1.66, 0.022, 0.022)],
            ring_segments=6,
            mat=mats["wood"],
        ))
        parts.extend(make_mini_lantern(f"arena_lan_{p_idx}", (in_x, in_y, 1.48), 0.95, mats))

    # 5 broad stone entrance steps descending toward -Y (y = -1.32 out to -2.02)
    step_count = 5
    for s in range(step_count):
        frac = (s + 1) / step_count
        h = 0.42 * (1.0 - s / step_count)
        y_pos = -1.36 - s * 0.16
        parts.append(make_box(f"arena_step_{s}", (1.10, 0.20, h), (0.0, y_pos, h * 0.5), mat=mats["stone_light"]))
    # Flanking cheek walls on the steps
    for sx in (-1.0, 1.0):
        parts.append(make_box(f"arena_cheek_{int(sx)}", (0.14, 0.86, 0.30), (sx * 0.60, -1.66, 0.15), rot_deg=(24.0, 0.0, 0.0), mat=mats["stone_mid"]))

    return join_objects(parts, "stage_pad_boss")


def _house_a_parts(mats: dict[str, bpy.types.Material], include_lantern: bool = True) -> list[bpy.types.Object]:
    """Parts for cozy riverside timber-frame house (~2.4 x 1.8 m, ~2.3 m tall)."""
    parts = []
    # Stone plinth
    parts.append(make_box("ha_plinth", (2.36, 1.76, 0.24), (0.0, 0.0, 0.12), mat=mats["stone_mid"]))
    # Warm plaster main walls
    parts.append(make_box("ha_walls", (2.18, 1.58, 1.24), (0.0, 0.0, 0.86), mat=mats["plaster"]))
    # Gable triangles front/back (actually X sides!)
    for sx in (-1.0, 1.0):
        bm_g = bmesh.new()
        x = sx * 1.09
        v0 = bm_g.verts.new((x, -0.79, 1.48))
        v1 = bm_g.verts.new((x,  0.79, 1.48))
        v2 = bm_g.verts.new((x,  0.00, 2.26))
        if sx > 0:
            bm_g.faces.new((v0, v1, v2))
        else:
            bm_g.faces.new((v1, v0, v2))
        parts.append(make_bmesh_object(f"ha_gable_{int(sx)}", bm_g, mat=mats["plaster"], smooth=False))

    # Dark timber corner posts & mid beams
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            parts.append(make_box(f"ha_post_{int(sx)}_{int(sy)}", (0.12, 0.12, 1.26), (sx * 1.08, sy * 0.78, 0.87), mat=mats["wood"]))
    parts.append(make_box("ha_beam_f", (2.26, 0.10, 0.10), (0.0, -0.79, 1.45), mat=mats["wood"]))
    parts.append(make_box("ha_beam_b", (2.26, 0.10, 0.10), (0.0,  0.79, 1.45), mat=mats["wood"]))

    # Timber door + glowing warm paper windows on front (-Y)
    parts.append(make_box("ha_door_frame", (0.58, 0.08, 0.94), (-0.42, -0.79, 0.71), mat=mats["wood"]))
    parts.append(make_box("ha_door", (0.46, 0.06, 0.86), (-0.42, -0.80, 0.67), mat=mats["wood_dark"]))
    # Warm glowing lantern-paper window with wooden mullion cross
    parts.append(make_box("ha_win_frame", (0.64, 0.08, 0.56), (0.46, -0.79, 0.96), mat=mats["wood"]))
    parts.append(make_box("ha_win_glow", (0.52, 0.05, 0.44), (0.46, -0.81, 0.96), mat=mats["lantern_paper"]))
    parts.append(make_box("ha_win_m1", (0.04, 0.06, 0.44), (0.46, -0.82, 0.96), mat=mats["wood"]))
    parts.append(make_box("ha_win_m2", (0.52, 0.06, 0.04), (0.46, -0.82, 0.96), mat=mats["wood"]))

    # Curved tiled roof + optional hanging eaves lantern
    parts.extend(make_curved_gable_roof("ha_roof", 2.75, 2.20, 1.44, 0.88, mats))
    if include_lantern:
        parts.extend(make_mini_lantern("ha_lan", (-0.88, -0.92, 1.24), 0.85, mats))
    return parts


def build_house_a(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Cozy riverside timber-frame house (~2.4 x 1.8 m, ~2.3 m tall)."""
    return join_objects(_house_a_parts(mats, include_lantern=True), "house_a")


def build_house_a_frame(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """House A without the fixed eaves lantern (paired with a live hanging lantern)."""
    return join_objects(_house_a_parts(mats, include_lantern=False), "house_a_frame")


def _house_b_parts(mats: dict[str, bpy.types.Material], include_lanterns: bool = True) -> list[bpy.types.Object]:
    """Parts for two-tier taller riverside shop/teahouse (~1.9 x 2.1 m, ~2.8 m tall)."""
    parts = []
    parts.append(make_box("hb_plinth", (1.96, 2.06, 0.24), (0.0, 0.0, 0.12), mat=mats["stone_mid"]))
    # Ground floor
    parts.append(make_box("hb_wall1", (1.80, 1.88, 1.18), (0.0, 0.0, 0.83), mat=mats["plaster"]))
    # Second floor slightly inset
    parts.append(make_box("hb_wall2", (1.58, 1.66, 0.78), (0.0, 0.0, 1.80), mat=mats["plaster"]))
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            parts.append(make_box(f"hb_post1_{int(sx)}_{int(sy)}", (0.11, 0.11, 1.20), (sx * 0.89, sy * 0.93, 0.84), mat=mats["wood"]))
            parts.append(make_box(f"hb_post2_{int(sx)}_{int(sy)}", (0.10, 0.10, 0.80), (sx * 0.78, sy * 0.82, 1.80), mat=mats["wood"]))

    # Front glowing shop windows + awning roof
    parts.append(make_box("hb_win1_f", (1.28, 0.08, 0.62), (0.0, -0.94, 0.88), mat=mats["wood"]))
    parts.append(make_box("hb_win1_g", (1.14, 0.05, 0.50), (0.0, -0.96, 0.88), mat=mats["lantern_paper"]))
    for xoff in (-0.30, 0.30):
        parts.append(make_box(f"hb_mul_{xoff}", (0.04, 0.06, 0.50), (xoff, -0.97, 0.88), mat=mats["wood"]))
    # Upper window
    parts.append(make_box("hb_win2_f", (0.76, 0.08, 0.44), (0.0, -0.83, 1.82), mat=mats["wood"]))
    parts.append(make_box("hb_win2_g", (0.64, 0.05, 0.34), (0.0, -0.85, 1.82), mat=mats["lantern_paper"]))

    # Mid-belt eave overhang
    parts.append(make_box("hb_eave_f", (2.15, 0.44, 0.08), (0.0, -1.04, 1.38), rot_deg=(18.0, 0.0, 0.0), mat=mats["roof_slate"]))
    parts.append(make_box("hb_eave_b", (2.15, 0.34, 0.08), (0.0,  1.00, 1.38), rot_deg=(-18.0, 0.0, 0.0), mat=mats["roof_slate"]))
    # Upper main roof
    parts.extend(make_curved_gable_roof("hb_roof", 2.22, 2.22, 2.14, 0.76, mats))
    if include_lanterns:
        # Two lanterns flanking the front awning
        for sx in (-1.0, 1.0):
            parts.extend(make_mini_lantern(f"hb_lan_{int(sx)}", (sx * 0.78, -1.16, 1.14), 0.82, mats))

    return parts


def build_house_b(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Two-tier taller riverside shop/teahouse (~1.9 x 2.1 m, ~2.8 m tall)."""
    return join_objects(_house_b_parts(mats, include_lanterns=True), "house_b")


def build_house_b_frame(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """House B without its two fixed awning lanterns (paired with live hanging lanterns)."""
    return join_objects(_house_b_parts(mats, include_lanterns=False), "house_b_frame")


def build_pavilion(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Open-sided riverside tea pavilion (~2.1 x 2.1 m, ~2.6 m tall)."""
    parts = []
    # Two-tier stone base + small front step
    parts.append(make_box("pav_base1", (2.15, 2.15, 0.16), (0.0, 0.0, 0.08), mat=mats["stone_mid"]))
    parts.append(make_box("pav_base2", (1.92, 1.92, 0.12), (0.0, 0.0, 0.22), mat=mats["stone_light"]))
    parts.append(make_box("pav_step", (0.90, 0.36, 0.14), (0.0, -1.16, 0.07), mat=mats["stone_light"]))

    # 4 corner timber pillars + upper tie beams + low wooden railings on 3 sides
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            parts.append(make_cylinder(f"pav_col_{int(sx)}_{int(sy)}", 0.075, 0.068, 1.48, (sx * 0.78, sy * 0.78, 0.28), segments=8, mat=mats["wood"]))
    for sy in (-1.0, 1.0):
        parts.append(make_box(f"pav_beam_x_{int(sy)}", (1.68, 0.10, 0.11), (0.0, sy * 0.78, 1.66), mat=mats["wood"]))
    for sx in (-1.0, 1.0):
        parts.append(make_box(f"pav_beam_y_{int(sx)}", (0.10, 1.68, 0.11), (sx * 0.78, 0.0, 1.66), mat=mats["wood"]))
        # Side wooden railings
        parts.append(make_box(f"pav_rail_{int(sx)}", (0.07, 1.48, 0.06), (sx * 0.78, 0.0, 0.76), mat=mats["wood"]))
    parts.append(make_box("pav_rail_b", (1.48, 0.07, 0.06), (0.0, 0.78, 0.76), mat=mats["wood"]))

    # Swept 4-sided pyramid-pagoda roof with upturned corners + gold finial
    bm = bmesh.new()
    rings_r = [
        (1.38, 1.72, 0.14),  # wide eaves with corner lift
        (1.02, 1.94, 0.06),
        (0.54, 2.26, 0.02),
        (0.06, 2.58, 0.00),
    ]
    r_verts = []
    for rad, z, lift in rings_r:
        row = []
        for k in range(8):
            ang = math.radians(k * 45.0 + 22.5)
            # Square footprint with slight corner flare
            cx = max(-1.0, min(1.0, math.cos(ang) * 1.15)) * rad
            cy = max(-1.0, min(1.0, math.sin(ang) * 1.15)) * rad
            is_corner = abs(abs(cx) - abs(cy)) < 0.25 * rad
            row.append(bm.verts.new((cx, cy, z + (lift if is_corner else 0.0))))
        r_verts.append(row)
    for ir in range(len(r_verts) - 1):
        for k in range(8):
            kn = (k + 1) % 8
            bm.faces.new((r_verts[ir][k], r_verts[ir][kn], r_verts[ir + 1][kn], r_verts[ir + 1][k]))
    bm.faces.new(r_verts[-1])
    bm.faces.new(list(reversed(r_verts[0])))
    parts.append(make_bmesh_object("pav_roof", bm, mat=mats["roof_slate"], smooth=False))
    parts.append(make_ellipsoid("pav_finial", (0.08, 0.08, 0.12), (0.0, 0.0, 2.66), segments=10, rings=8, mat=mats["gold"]))

    # Two glowing hanging lanterns under front corners
    for sx in (-1.0, 1.0):
        parts.extend(make_mini_lantern(f"pav_lan_{int(sx)}", (sx * 0.94, -0.94, 1.48), 0.85, mats))

    return join_objects(parts, "pavilion")


def build_bridge_arch(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Curved stone arch bridge (~3.4 m span along X, ~1.35 m wide along Y, arch crown ~0.68 m)."""
    parts = []
    segs = 14
    span = 3.4
    half_w = 0.66

    def deck_z(x: float) -> float:
        t = x / (span * 0.5)
        return 0.08 + 0.58 * max(0.0, 1.0 - t * t)

    def arch_under_z(x: float) -> float:
        t = x / (span * 0.42)
        if abs(t) >= 1.0:
            return 0.0
        return 0.46 * math.sqrt(max(0.0, 1.0 - t * t))

    # Build arched bridge deck + underside arch solid via bmesh
    bm = bmesh.new()
    top_l, top_r, bot_l, bot_r = [], [], [], []
    for i in range(segs + 1):
        x = -span * 0.5 + span * (i / segs)
        zt = deck_z(x)
        zb = min(zt - 0.12, arch_under_z(x))
        top_l.append(bm.verts.new((x,  half_w, zt)))
        top_r.append(bm.verts.new((x, -half_w, zt)))
        bot_l.append(bm.verts.new((x,  half_w, zb)))
        bot_r.append(bm.verts.new((x, -half_w, zb)))
    for i in range(segs):
        bm.faces.new((top_r[i], top_r[i + 1], top_l[i + 1], top_l[i]))
        bm.faces.new((bot_l[i], bot_l[i + 1], bot_r[i + 1], bot_r[i]))
        bm.faces.new((top_l[i], top_l[i + 1], bot_l[i + 1], bot_l[i]))
        bm.faces.new((bot_r[i], bot_r[i + 1], top_r[i + 1], top_r[i]))
    bm.faces.new((top_l[0], bot_l[0], bot_r[0], top_r[0]))
    bm.faces.new((top_r[-1], bot_r[-1], bot_l[-1], top_l[-1]))
    parts.append(make_bmesh_object("bridge_span", bm, mat=mats["stone_mid"], smooth=False))

    # Curved side parapets + end stone bollards
    for side, sy in (("l", 1.0), ("r", -1.0)):
        y = sy * (half_w - 0.07)
        pts = []
        for i in range(segs + 1):
            x = -span * 0.5 + span * (i / segs)
            pts.append((x, y, deck_z(x) + 0.18, 0.065, 0.15))
        parts.append(make_swept_clump(f"bridge_wall_{side}", pts, ring_segments=4, mat=mats["stone_light"], smooth=False))
        for end_x in (-span * 0.48, 0.0, span * 0.48):
            parts.append(make_box(f"bridge_post_{side}_{end_x:.1f}", (0.16, 0.16, 0.44), (end_x, y, deck_z(end_x) + 0.22), mat=mats["stone_light"]))

    return join_objects(parts, "bridge_arch")


def _willow_trunk_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    parts = []
    trunk_ctrl = [
        (0.00, 0.00, 0.00, 0.22, 0.20),
        (0.06, -0.04, 0.70, 0.15, 0.14),
        (0.14, -0.02, 1.45, 0.11, 0.11),
        (0.08,  0.04, 2.05, 0.07, 0.07),
    ]
    parts.append(make_swept_clump("willow_trunk", catmull_rom_samples(trunk_ctrl, 3), ring_segments=8, mat=mats["bark"], smooth=False))

    # 3 spreading limbs
    for b_idx, (bx, by, bz) in enumerate([(0.65, -0.35, 2.35), (-0.62, -0.25, 2.30), (0.05, 0.65, 2.38)]):
        b_ctrl = [
            (0.10, 0.02, 1.65, 0.08, 0.08),
            (bx * 0.55, by * 0.55, 2.05, 0.06, 0.06),
            (bx, by, bz, 0.03, 0.03),
        ]
        parts.append(make_swept_clump(f"willow_limb_{b_idx}", b_ctrl, ring_segments=6, mat=mats["bark"], smooth=False))
    return parts


def _willow_canopy_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    parts = []
    # Upper crown foliage domes
    for c_idx, (cx, cy, cz, rx, rz) in enumerate([
        (0.05,  0.00, 2.55, 0.92, 0.48),
        (0.58, -0.32, 2.38, 0.62, 0.38),
        (-0.56, -0.22, 2.34, 0.64, 0.38),
        (0.08,  0.56, 2.40, 0.62, 0.38),
    ]):
        parts.append(make_ellipsoid(f"willow_dome_{c_idx}", (rx, rx * 0.94, rz), (cx, cy, cz), segments=10, rings=7, mat=mats["willow_green"], smooth=False))

    # 12 graceful drooping willow curtains hanging down around the crown
    for k in range(12):
        ang = 2.0 * math.pi * k / 12.0 + (0.15 if k % 2 else 0.0)
        rad = 0.78 + (0.14 if k % 3 == 0 else 0.0)
        z_top = 2.32 + 0.12 * math.sin(k * 1.7)
        z_bot = 0.78 + 0.28 * ((k % 3) / 2.0)
        x0, y0 = rad * math.cos(ang), rad * math.sin(ang)
        x1, y1 = (rad + 0.16) * math.cos(ang), (rad + 0.16) * math.sin(ang)
        ctrl = [
            (x0 * 0.85, y0 * 0.85, z_top, 0.13, 0.09),
            (x1, y1, (z_top + z_bot) * 0.55, 0.11, 0.08),
            (x1 * 1.03, y1 * 1.03, z_bot, 0.02, 0.02),
        ]
        mat = mats["willow_green"] if k % 2 == 0 else mats["willow_light"]
        parts.append(make_swept_clump(f"willow_drape_{k}", catmull_rom_samples(ctrl, 2), ring_segments=5, mat=mat, smooth=False))
    return parts


def build_willow(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Weeping willow tree (~3.0 m tall) with gnarled trunk and cascading willow curtains."""
    return join_objects(_willow_trunk_parts(mats) + _willow_canopy_parts(mats), "willow")


def build_willow_trunk(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Static gnarled willow trunk & limbs (paired with wind-animated willow_canopy)."""
    return join_objects(_willow_trunk_parts(mats), "willow_trunk")


def build_willow_canopy(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Willow foliage crown & hanging curtains for vertex-shader wind animation."""
    return join_objects(_willow_canopy_parts(mats), "willow_canopy")


def _pine_trunk_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    trunk = catmull_rom_samples([
        (0.00, 0.00, 0.00, 0.16, 0.15),
        (-0.08, 0.04, 0.75, 0.12, 0.11),
        (0.08, -0.04, 1.55, 0.09, 0.09),
        (0.02,  0.00, 2.35, 0.05, 0.05),
    ], 3)
    return [make_swept_clump("pine_trunk", trunk, ring_segments=7, mat=mats["bark"], smooth=False)]


def _pine_canopy_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    parts = []
    # 5 layered sculpted pine needle cushions (flat bottoms, domed tops)
    pads = [
        (0.45, -0.20, 1.38, 0.62, 0.22),
        (-0.48, 0.18, 1.66, 0.66, 0.24),
        (0.32,  0.34, 1.98, 0.56, 0.22),
        (-0.24, -0.32, 2.24, 0.54, 0.22),
        (0.02,  0.00, 2.58, 0.62, 0.26),
    ]
    for idx, (px, py, pz, r, h) in enumerate(pads):
        pad = make_ellipsoid(f"pine_pad_{idx}", (r, r * 0.88, h), (px, py, pz), segments=10, rings=6, mat=mats["pine_green"], smooth=False)
        for v in pad.data.vertices:
            if v.co.z < pz - h * 0.25:
                v.co.z = pz - h * 0.25
        pad.data.update()
        parts.append(pad)
    return parts


def build_pine(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Stylized East-Asian garden pine (~2.8 m tall) with layered cloud-like evergreen pads."""
    return join_objects(_pine_trunk_parts(mats) + _pine_canopy_parts(mats), "pine")


def build_pine_trunk(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Static garden pine trunk (paired with wind-animated pine_canopy)."""
    return join_objects(_pine_trunk_parts(mats), "pine_trunk")


def build_pine_canopy(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Layered pine needle cushions for vertex-shader wind animation."""
    return join_objects(_pine_canopy_parts(mats), "pine_canopy")


def _lantern_post_frame_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    return [
        make_cylinder("lp_base", 0.13, 0.10, 0.18, (0.0, 0.0, 0.0), segments=8, mat=mats["stone_mid"]),
        make_cylinder("lp_pole", 0.062, 0.052, 1.82, (0.0, 0.0, 0.16), segments=8, mat=mats["wood"]),
        make_box("lp_arm", (0.56, 0.07, 0.07), (0.20, 0.0, 1.84), mat=mats["wood"]),
        make_box("lp_brace", (0.34, 0.05, 0.05), (0.14, 0.0, 1.66), rot_deg=(0.0, -42.0, 0.0), mat=mats["wood"]),
        make_box("lp_cap", (0.18, 0.18, 0.08), (0.0, 0.0, 2.00), mat=mats["roof_slate"]),
    ]


def build_lantern_post(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Single wooden riverside lantern post (~1.95 m tall) with glowing hanging lantern."""
    parts = _lantern_post_frame_parts(mats)
    parts.extend(make_mini_lantern("lp_lan", (0.40, 0.0, 1.56), 1.05, mats))
    return join_objects(parts, "lantern_post")


def build_lantern_post_frame(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Static lantern post without its hanging lantern (lantern attaches at (0.40, 0, 1.805))."""
    return join_objects(_lantern_post_frame_parts(mats), "lantern_post_frame")


def build_lantern_hanging(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Standalone swaying paper lantern with origin (0, 0, 0) at the top cord hook."""
    parts = []
    # Short dark hanging cord from z=0 down to top cap
    parts.append(make_cylinder("lh_cord", 0.010, 0.010, 0.12, (0.0, 0.0, -0.12), segments=6, mat=mats["wood_dark"]))
    # Lantern body centered at z = -0.23 below hook (matching post/string proportions)
    parts.extend(make_mini_lantern("lh", (0.0, 0.0, -0.23), 1.0, mats))
    return join_objects(parts, "lantern_hanging")


def _lantern_string_post_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    parts = []
    for sx in (-1.0, 1.0):
        px = sx * 1.50
        parts.append(make_cylinder(f"ls_base_{int(sx)}", 0.12, 0.095, 0.16, (px, 0.0, 0.0), segments=8, mat=mats["stone_mid"]))
        parts.append(make_cylinder(f"ls_post_{int(sx)}", 0.06, 0.05, 2.15, (px, 0.0, 0.14), segments=8, mat=mats["wood"]))
        parts.append(make_ellipsoid(f"ls_finial_{int(sx)}", (0.065, 0.065, 0.065), (px, 0.0, 2.31), segments=8, rings=6, mat=mats["gold"]))
    return parts


def _lantern_string_rope_obj(mats: dict[str, bpy.types.Material], name: str = "ls_rope") -> bpy.types.Object:
    def rope_z(x: float) -> float:
        t = x / 1.5
        return 1.82 + 0.36 * (t * t)

    rope_pts = []
    for i in range(17):
        x = -1.5 + 3.0 * (i / 16.0)
        rope_pts.append((x, 0.0, rope_z(x), 0.014, 0.014))
    return make_swept_clump(name, rope_pts, ring_segments=6, mat=mats["wood_dark"])


def build_lantern_string(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Two wooden posts exactly 3.0 units apart (-1.5 to +1.5) with a sagging rope & 5 glowing lanterns."""
    parts = _lantern_string_post_parts(mats)
    parts.append(_lantern_string_rope_obj(mats, "ls_rope"))

    # 5 lanterns hung evenly along the span
    for i in range(5):
        x = -1.0 + 2.0 * (i / 4.0)
        t = x / 1.5
        z_attach = 1.82 + 0.36 * (t * t)
        parts.extend(make_mini_lantern(f"ls_lan_{i}", (x, 0.0, z_attach - 0.18), 0.92, mats))

    return join_objects(parts, "lantern_string")


def build_lantern_string_posts(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Static side posts of lantern_string (paired with live rope and swaying lanterns)."""
    return join_objects(_lantern_string_post_parts(mats), "lantern_string_posts")


def build_lantern_string_rope(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Standalone sagging catenary rope (-1.5 to +1.5) for breeze sway animation."""
    return _lantern_string_rope_obj(mats, "lantern_string_rope")


def build_street_banner(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Wall-mounted vertical cloth shop pennant with origin (0, 0, 0) at the wall bracket.

    Timber rod extends along +X (0.0 -> 0.64 m); subdivided cloth hangs from z=-0.04
    down to z=-1.04 so a vertex-shader wind ripple bends it cleanly while the top rod
    stays rigidly fixed to the house wall.
    """
    parts = []
    # Wall mount plate + horizontal timber rod + small brace + gold tip finial
    parts.append(make_box("sb_mount", (0.05, 0.10, 0.28), (0.025, 0.0, -0.09), mat=mats["wood_dark"]))
    parts.append(make_cylinder("sb_rod", 0.022, 0.018, 0.64, (0.0, 0.0, 0.0), segments=6, mat=mats["wood"]))
    # Rotate rod from +Z to +X around Y
    rod = parts[-1]
    rot_m = Euler((0.0, math.radians(90.0), 0.0), "XYZ").to_matrix().to_4x4()
    rod.data.transform(rot_m)
    rod.data.update()
    parts.append(make_box("sb_brace", (0.28, 0.03, 0.03), (0.11, 0.0, -0.11), rot_deg=(0.0, -42.0, 0.0), mat=mats["wood_dark"]))
    parts.append(make_ellipsoid("sb_finial", (0.038, 0.038, 0.038), (0.65, 0.0, 0.0), segments=8, rings=6, mat=mats["gold"]))

    # Subdivided vertical hanging cloth sheet (4 cols x 10 rows) with gentle swallowtail notch
    bm = bmesh.new()
    nx, nz = 4, 10
    x0, x1 = 0.15, 0.55
    z_top, z_bot = -0.03, -1.03
    grid = []
    for iz in range(nz + 1):
        v = iz / nz  # 0 at rod, 1 at bottom hem
        row = []
        for ix in range(nx + 1):
            u = ix / nx  # 0..1 across width
            x = x0 + (x1 - x0) * u
            # Subtle swallowtail indent at center of bottom hem
            center_factor = 1.0 - abs(u - 0.5) * 2.0
            notch = 0.12 * center_factor * (v ** 3)
            z = z_top + (z_bot - z_top) * v + notch
            # Slight natural resting S-curve along Y so it reads 3D even at rest
            y = 0.018 * math.sin(v * math.pi)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for iz in range(nz):
        for ix in range(nx):
            bm.faces.new((grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]))
    parts.append(make_bmesh_object("sb_cloth", bm, mat=mats["banner_cinnabar"], smooth=True))

    # Gold header strip + bottom corner tassels (tassels move with cloth hem via vertex shader)
    parts.append(make_box("sb_trim_top", (0.42, 0.032, 0.055), (0.35, 0.0, -0.045), mat=mats["gold"]))
    for tx in (0.17, 0.53):
        parts.append(make_cylinder(f"sb_tassel_{tx:.2f}", 0.022, 0.009, 0.11, (tx, 0.0, -1.14), segments=6, mat=mats["gold"]))

    return join_objects(parts, "street_banner")


def build_rock_a(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Faceted mossy river boulder cluster."""
    parts = []
    specs = [
        (0.00,  0.00, 0.24, (0.42, 0.34, 0.28), (8, 12, 18), "stone_mid"),
        (0.32, -0.14, 0.16, (0.26, 0.22, 0.19), (-10, 18, 45), "stone_dark"),
        (-0.28, 0.12, 0.13, (0.22, 0.18, 0.16), (14, -8, -22), "stone_light"),
    ]
    for i, (x, y, z, rad, rot, mkey) in enumerate(specs):
        r = make_ellipsoid(f"ra_{i}", rad, (x, y, z), tuple(math.radians(a) for a in rot), segments=7, rings=5, mat=mats[mkey], smooth=False)
        for v in r.data.vertices:
            if v.co.z < 0.0:
                v.co.z = 0.0
        r.data.update()
        parts.append(r)
    return join_objects(parts, "rock_a")


def build_rock_b(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Flat layered riverside slate rock ledge with subtle moss cap."""
    parts = []
    slab1 = make_ellipsoid("rb_1", (0.56, 0.42, 0.20), (0.0, 0.0, 0.14), (0.0, 0.0, math.radians(15)), segments=8, rings=5, mat=mats["stone_dark"], smooth=False)
    slab2 = make_ellipsoid("rb_2", (0.38, 0.30, 0.15), (-0.18, 0.10, 0.25), (0.0, 0.0, math.radians(-20)), segments=7, rings=5, mat=mats["stone_mid"], smooth=False)
    moss = make_ellipsoid("rb_moss", (0.30, 0.22, 0.07), (-0.16, 0.08, 0.34), segments=7, rings=4, mat=mats["grass_light"], smooth=False)
    for obj in (slab1, slab2):
        for v in obj.data.vertices:
            if v.co.z < 0.0:
                v.co.z = 0.0
        obj.data.update()
    parts.extend([slab1, slab2, moss])
    return join_objects(parts, "rock_b")


def build_bush(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Cozy multi-lobe low-poly garden shrub."""
    parts = []
    blobs = [
        (0.00,  0.00, 0.26, (0.34, 0.32, 0.28), "willow_green"),
        (0.26, -0.10, 0.20, (0.24, 0.22, 0.22), "willow_light"),
        (-0.24, -0.08, 0.21, (0.25, 0.23, 0.22), "pine_green"),
        (0.10,  0.22, 0.20, (0.23, 0.22, 0.21), "willow_green"),
        (-0.14, 0.20, 0.18, (0.21, 0.20, 0.19), "willow_light"),
    ]
    for i, (x, y, z, rad, mkey) in enumerate(blobs):
        b = make_ellipsoid(f"bush_{i}", rad, (x, y, z), segments=8, rings=6, mat=mats[mkey], smooth=False)
        for v in b.data.vertices:
            if v.co.z < 0.0:
                v.co.z = 0.0
        b.data.update()
        parts.append(b)
    return join_objects(parts, "bush")


def build_stairs(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Chunky carved stone staircase (1.4 m wide, 1.5 m deep, 0.75 m rise, 6 treads + side walls)."""
    parts = []
    n = 6
    total_d = 1.50
    total_h = 0.75
    tread_d = total_d / n
    for i in range(n):
        h = total_h * (i + 1) / n
        y = -total_d * 0.5 + (i + 0.5) * tread_d
        parts.append(make_box(f"st_tread_{i}", (1.16, tread_d + 0.02, h), (0.0, y, h * 0.5), mat=mats["stone_light"]))
    # Flanking low stone side walls sloping UP along +Y matching the steps
    for sx in (-1.0, 1.0):
        parts.append(make_box(f"st_wall_{int(sx)}", (0.16, total_d + 0.04, 0.36), (sx * 0.64, 0.0, total_h * 0.50), rot_deg=(26.0, 0.0, 0.0), mat=mats["stone_mid"]))
        parts.append(make_box(f"st_post_lo_{int(sx)}", (0.20, 0.20, 0.34), (sx * 0.64, -total_d * 0.5, 0.17), mat=mats["stone_mid"]))
        parts.append(make_box(f"st_post_hi_{int(sx)}", (0.20, 0.20, total_h + 0.22), (sx * 0.64, total_d * 0.5, (total_h + 0.22) * 0.5), mat=mats["stone_mid"]))
    return join_objects(parts, "stairs")


def build_dock(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Riverside wooden pier/dock (~1.5 m wide x 2.2 m long, deck height 0.32 m)."""
    parts = []
    # 6 pilings
    for sx in (-0.64, 0.64):
        for sy in (-0.96, 0.0, 0.96):
            h = 0.54 if abs(sy) > 0.5 else 0.30
            parts.append(make_cylinder(f"dock_pile_{sx:.1f}_{sy:.1f}", 0.075, 0.068, h, (sx, sy, 0.0), segments=8, mat=mats["wood_dark"]))
    # Longitudinal stringers
    for sx in (-0.52, 0.52):
        parts.append(make_box(f"dock_str_{sx:.1f}", (0.11, 2.14, 0.09), (sx, 0.0, 0.25), mat=mats["wood_dark"]))
    # 9 weathered timber deck planks
    for i in range(9):
        y = -0.96 + i * 0.24
        parts.append(make_box(f"dock_plank_{i}", (1.48, 0.20, 0.06), (0.0, y, 0.32), mat=mats["wood"]))
    return join_objects(parts, "dock")


def build_ground_tile(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """4x4 m stylized grass ground tile with soft beveled mossy-earth rim."""
    bm = bmesh.new()
    # Grid 8x8 on top (4.0 x 4.0) tapering gently down to 4.18 x 4.18 at Z = 0.0
    n = 8
    size = 4.0
    half = size * 0.5
    top_h = 0.14
    top_grid = []
    for iy in range(n + 1):
        row = []
        y = -half + size * (iy / n)
        for ix in range(n + 1):
            x = -half + size * (ix / n)
            # Soft rounded edge drop on outer perimeter, gentle organic ripple inside
            edge_dist = min(half - abs(x), half - abs(y))
            edge_drop = 0.0 if edge_dist > 0.3 else -0.04 * (1.0 - edge_dist / 0.3)
            ripple = 0.025 * math.sin(x * 1.4) * math.cos(y * 1.4) if edge_dist > 0.35 else 0.0
            row.append(bm.verts.new((x, y, top_h + edge_drop + ripple)))
        top_grid.append(row)

    for iy in range(n):
        for ix in range(n):
            bm.faces.new((top_grid[iy][ix], top_grid[iy][ix + 1], top_grid[iy + 1][ix + 1], top_grid[iy + 1][ix]))

    # Soft beveled earth skirt down to Z = 0.0
    perimeter_top = (
        [top_grid[0][ix] for ix in range(n)]
        + [top_grid[iy][n] for iy in range(n)]
        + [top_grid[n][ix] for ix in range(n, 0, -1)]
        + [top_grid[iy][0] for iy in range(n, 0, -1)]
    )
    perimeter_bot = [bm.verts.new((v.co.x * 1.04, v.co.y * 1.04, 0.0)) for v in perimeter_top]
    m = len(perimeter_top)
    for i in range(m):
        j = (i + 1) % m
        bm.faces.new((perimeter_top[i], perimeter_bot[i], perimeter_bot[j], perimeter_top[j]))
    bm.faces.new(list(reversed(perimeter_bot)))

    tile = make_bmesh_object("ground_tile", bm, mat=mats["grass"], smooth=False)
    return tile


def main() -> None:
    clear_scene()
    mats = {
        "stone_dark": make_material("kit_stone_dark", "#3f4756", roughness=0.86),
        "stone_mid": make_material("kit_stone_mid", "#646d7a", roughness=0.84),
        "stone_light": make_material("kit_stone_light", "#9ca2a8", roughness=0.82),
        "gold": make_material("kit_gold", "#dfb14c", roughness=0.60),
        "wood": make_material("kit_wood", "#8a5634", roughness=0.80),
        "wood_dark": make_material("kit_wood_dark", "#543521", roughness=0.84),
        "plaster": make_material("kit_plaster", "#dfd3bc", roughness=0.86),
        "roof_slate": make_material("kit_roof_slate", "#414c61", roughness=0.78),
        "roof_trim": make_material("kit_roof_trim", "#58657d", roughness=0.76),
        "cinnabar": make_material("kit_cinnabar", "#c8423b", roughness=0.66),
        "banner_cinnabar": make_material("banner_cinnabar", "#c8423b", roughness=0.78),
        "lantern_paper": make_material("lantern_paper", "#ffd578", roughness=0.62, emission_hex="#ffba42", emission_strength=1.2),
        "bark": make_material("kit_bark", "#6b4932", roughness=0.88),
        "willow_green": make_material("kit_willow_green", "#497d4c", roughness=0.82),
        "willow_light": make_material("kit_willow_light", "#699c58", roughness=0.80),
        "pine_green": make_material("kit_pine_green", "#34664d", roughness=0.84),
        "grass": make_material("kit_grass", "#5c7e44", roughness=0.88),
        "grass_light": make_material("kit_grass_light", "#789c54", roughness=0.86),
    }

    pieces = {
        "stage_pad": build_stage_pad(mats),
        "stage_pad_boss": build_stage_pad_boss(mats),
        "house_a": build_house_a(mats),
        "house_b": build_house_b(mats),
        "pavilion": build_pavilion(mats),
        "bridge_arch": build_bridge_arch(mats),
        "willow": build_willow(mats),
        "pine": build_pine(mats),
        "lantern_post": build_lantern_post(mats),
        "lantern_string": build_lantern_string(mats),
        "rock_a": build_rock_a(mats),
        "rock_b": build_rock_b(mats),
        "bush": build_bush(mats),
        "stairs": build_stairs(mats),
        "dock": build_dock(mats),
        "ground_tile": build_ground_tile(mats),
        # Modular living-street pieces (split static frames + animated props)
        "lantern_hanging": build_lantern_hanging(mats),
        "lantern_post_frame": build_lantern_post_frame(mats),
        "lantern_string_posts": build_lantern_string_posts(mats),
        "lantern_string_rope": build_lantern_string_rope(mats),
        "street_banner": build_street_banner(mats),
        "house_a_frame": build_house_a_frame(mats),
        "house_b_frame": build_house_b_frame(mats),
        "willow_trunk": build_willow_trunk(mats),
        "willow_canopy": build_willow_canopy(mats),
        "pine_trunk": build_pine_trunk(mats),
        "pine_canopy": build_pine_canopy(mats),
    }

    tris = count_triangles(list(pieces.values()))
    print(f"Lantern Haven kit triangle count: {tris} (budget < 35000)")
    assert tris < 35000, f"Exceeded 35k triangle budget: {tris}"

    # Temporarily arrange the kit pieces tightly on a clean showcase grid for visual inspection
    gallery_pos = {
        "ground_tile":          (-4.5,  3.8, 0.0),
        "stage_pad_boss":       (-0.2,  3.8, 0.0),
        "house_a":              ( 3.2,  3.8, 0.0),
        "house_b":              ( 6.1,  3.8, 0.0),
        "pavilion":             (-4.5,  0.0, 0.0),
        "bridge_arch":          (-0.8,  0.0, 0.0),
        "willow":               ( 2.6,  0.0, 0.0),
        "pine":                 ( 5.4,  0.0, 0.0),
        "lantern_string":       (-4.0, -3.6, 0.0),
        "dock":                 (-0.6, -3.6, 0.0),
        "stairs":               ( 2.0, -3.6, 0.0),
        "stage_pad":            ( 4.0, -3.4, 0.0),
        "lantern_post":         ( 5.4, -3.4, 0.0),
        "rock_a":               ( 6.6, -2.8, 0.0),
        "rock_b":               ( 6.6, -4.2, 0.0),
        "bush":                 ( 4.0, -4.7, 0.0),
        "street_banner":        ( 8.2,  0.4, 1.5),
        "lantern_hanging":      ( 8.2, -1.2, 1.0),
        "lantern_post_frame":   ( 8.2, -3.4, 0.0),
        "lantern_string_posts": (-4.0, -6.6, 0.0),
        "lantern_string_rope":  (-4.0, -6.6, 0.0),
        "house_a_frame":        ( 3.2,  7.2, 0.0),
        "house_b_frame":        ( 6.1,  7.2, 0.0),
        "willow_trunk":         ( 0.0, -6.6, 0.0),
        "willow_canopy":        ( 2.6, -6.6, 0.0),
        "pine_trunk":           ( 5.0, -6.6, 0.0),
        "pine_canopy":          ( 7.0, -6.6, 0.0),
    }
    for name, pos in gallery_pos.items():
        pieces[name].location = Vector(pos)

    paths = render_turntable_previews(
        out_dir=PREVIEW_DIR,
        target_center=(0.9, 0.1, 0.9),
        distance=25.0,
        bg_hex="#7c8ea3",
        dark_studio=False,
        resolution=768,
        extra_views=[("top_angle", 25.0, 42.0)],
    )
    make_contact_sheet(paths, os.path.join(PREVIEW_DIR, "contact.png"), cols=2)

    # Reset every piece back to origin (0, 0, 0) at base center before GLB export!
    for obj in pieces.values():
        obj.location = Vector((0.0, 0.0, 0.0))

    export_glb(OUT_GLB, export_animations=False)
    summary = inspect_glb(OUT_GLB)
    assert summary["triangles"] < 35000, f"GLB tris exceeded 35k: {summary['triangles']}"
    expected_nodes = set(pieces.keys())
    assert expected_nodes.issubset(set(summary["nodes"])), f"Missing nodes: {expected_nodes - set(summary['nodes'])}"
    assert any(m["name"] == "lantern_paper" for m in summary["materials"]), "Missing lantern_paper material"
    print("Lantern Haven kit export verified successfully!")


if __name__ == "__main__":
    main()
